"""Build an offline reader and optional download bundles using only Python 3.10+."""
import argparse
import copy
import hashlib
import json
import os
from pathlib import Path
import re
import sys
from urllib.parse import quote, urlsplit
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PROJECT = "xg-ai-showcase"


def read(path):
    return path.read_text(encoding="utf-8").strip()


def require(ok, message):
    if not ok:
        raise ValueError(message)


def local(base, name):
    require(isinstance(name, str) and name and not name.startswith(("/", ".")) and
            not any(x in name for x in ("..", ":", "\\", "#", "?")), f"Invalid local path: {name}")
    p = base / name
    require(p.is_file() and p.resolve().is_relative_to(base.resolve())
            and p.resolve().is_relative_to(ROOT) and p.stat().st_size, f"Missing or unsafe: {p}")
    return p.relative_to(ROOT).as_posix()


def parse_record(path, keys):
    data = json.loads(read(path))
    for key in keys.split():
        require(data.get(key), f"{path}: missing {key}")
    return data


def check_douyin_url(record, path):
    if "douyin_url" not in record:
        return
    url = record["douyin_url"]
    require(isinstance(url, str) and re.fullmatch(
        r"https://(?:www\.douyin\.com/video/[0-9]+|v\.douyin\.com/[a-zA-Z0-9_-]+)/?", url
    ), f"{path}: invalid douyin_url, use a Douyin video URL or share link")


def media_base():
    setting = json.loads(read(ROOT / "media.json"))
    url = os.getenv("XG_MEDIA_BASE_URL", setting["base_url"]).strip().rstrip("/")
    if url:
        parts = urlsplit(url)
        require(parts.scheme == "https" and parts.hostname and "@" not in parts.netloc
                and "?" not in url and "#" not in url and chr(92) not in url and
                not any(c.isspace() for c in url), "Use a public HTTPS media base URL without credentials or query parameters")
    return url


class Media:
    """Resolve only referenced paths. Never fetch, sync or publish anything."""
    def __init__(self, base, strict=False):
        self.base = base
        self.strict = strict
        self.files = set()
        self.missing = set()
        self.checksums = {}
        for line in read(ROOT / "SHA256SUMS").splitlines():
            digest, rel = line.split(maxsplit=1)
            require(re.fullmatch("[a-f0-9]{64}", digest) and rel not in self.checksums, rel)
            self.checksums[rel] = digest

    def resolve(self, directory, name):
        require(isinstance(name, str) and re.fullmatch(r"[a-zA-Z0-9_./-]+", name)
                and ".." not in name and not name.startswith(("/", ".")), f"Invalid media path: {name}")
        file = directory / name
        rel = file.relative_to(ROOT).as_posix()
        require(file.resolve().is_relative_to(ROOT) and file.resolve() == file and
                rel.startswith(("assets/", "downloads/")), f"Unsafe path: {rel}")
        if not file.is_file():
            require(not self.strict, f"Missing media: {rel}")
            self.missing.add(rel)
            return self.base + "/" + quote(rel) if self.base else None
        require(file.stat().st_size, f"Empty media: {rel}")
        if rel in self.checksums and file not in self.files:
            sha = hashlib.sha256()
            with file.open("rb") as stream:
                for block in iter(lambda: stream.read(1024 * 1024), b""):
                    sha.update(block)
            require(sha.hexdigest() == self.checksums[rel], f"Checksum mismatch: {rel}")
        self.files.add(file)
        return rel


def load_cases(resources, selected=None):
    cases = []
    slugs = set()
    for meta in sorted(ROOT.glob("cases/*/*/case.json")):
        case_dir = meta.parent
        slug = case_dir.name
        if selected and selected != slug:
            continue
        require(re.fullmatch(r"[a-z0-9-]+", slug), slug)
        require(slug not in slugs, f"Duplicate case id: {slug}")
        slugs.add(slug)
        kind = case_dir.parent.name
        require(kind in {"video", "interactive"}, f"Unknown case type: {kind}")
        case = parse_record(meta, "title source focus")
        case.update(id=slug, kind=kind, runs=[], textUrl=local(case_dir, "prompt.txt"))
        case["prompt"] = read(ROOT / case["textUrl"])
        require(case["prompt"], f"{meta}: empty prompt")
        if kind == "interactive":
            check_douyin_url(case, meta)
            require(isinstance(case.get("video_label", ""), str), f"{meta}: invalid video_label")
            scenes = case.get("scenes", [])
            require(isinstance(scenes, list) and all(isinstance(s, str) and s.strip() for s in scenes),
                    f"{meta}: invalid scenes")
            cases.append(case)
            continue
        require(isinstance(case.get("duration"), (int, float)) and case["duration"] > 0,
                f"{meta}: invalid duration")
        if case.get("short"):
            case["shortUrl"] = local(case_dir, case["short"])
            case["brief"] = read(ROOT / case["shortUrl"])
        for path in sorted(case_dir.glob("runs/*/run.json")):
            rd = path.parent
            require(re.fullmatch(r"[a-z0-9._-]+", rd.name), rd.name)
            media = ROOT / "assets" / slug / rd.name
            r = parse_record(path, "model client date cover versions description")
            local(rd, "README.md")
            r["id"] = rd.name
            check_douyin_url(r, path)
            r["cover"] = resources.resolve(media, r["cover"])
            for v in r["versions"]:
                require(v.get("name"), f"{path}: unnamed version")
                v["file"] = resources.resolve(media, v["file"])
                if "reference" in v:
                    v["reference"] = resources.resolve(media, v["reference"])
                if "followup" in v:
                    v["followup"] = local(rd, v["followup"])
                key = v.pop("project", None)
                if key:
                    require(re.fullmatch(r"[a-z0-9._/-]+\.zip", key) and
                            ".." not in key and not key.startswith("/"), f"Invalid project: {key}")
                    v["bundle"] = resources.resolve(ROOT / "downloads", key)
                    if v["bundle"] and not v["bundle"].startswith("https:"):
                        v["mb"] = round((ROOT / v["bundle"]).stat().st_size / 1048576, 1)
            if r.get("compare"):
                clip = r["compare"]
                require(0 <= clip["start"] < clip["end"] <= case["duration"] and
                        len(r["versions"]) > 1, f"{path}: invalid comparison")
                clip["file"] = resources.resolve(media, clip["file"])
            if "materials" in r:
                r["materials"] = local(rd, r["materials"])
                r["imagePrompts"] = read(ROOT / r["materials"])
            for img in r.get("stills", []):
                img["file"] = resources.resolve(media, img["file"])
            case["runs"].append(r)
        case["runs"].sort(key=lambda r: r["date"], reverse=True)
        cases.append(case)
    require(cases, "No matching cases")
    return sorted(cases, key=lambda x: x.get("order", 999))


def render(cases, include_projects):
    data = copy.deepcopy(cases)
    if not include_projects:
        for c in data:
            for r in c["runs"]:
                for v in r["versions"]:
                    v.pop("bundle", None)
                    v.pop("mb", None)
    ideas = []
    for line in read(ROOT / "IDEAS.md").splitlines():
        if line.startswith("## "):
            ideas.append({"title": line[3:], "rows": []})
        elif line.startswith("| ") and not line.startswith(("| 选题", "| ---")):
            a, b = line.strip("|").split("|")
            ideas[-1]["rows"].append([a.strip(), b.strip()])
    template = read(ROOT / "web/template.html")
    content = json.dumps({"cases": data, "ideas": ideas}, ensure_ascii=False)
    return template.replace("<!--CATALOG-->", content.replace("<", r"\u003c")) + "\n"


def check_links():
    count = 0
    for path in ROOT.rglob("*.md"):
        if path.relative_to(ROOT).parts[0] in {".git", "dist", "downloads", "assets", "covers"}:
            continue
        body = re.sub(r"\x60{3}.*?\x60{3}", "", read(path), flags=re.S)
        for href in re.findall(r"\]\(([^)]+)\)", body):
            if href.startswith(("https://", "http://", "#")):
                continue
            name, _, anchor = href.partition("#")
            dest = (path.parent / name).resolve()
            require(dest.is_relative_to(ROOT) and dest.is_file(), f"{path.name}: broken {href}")
            if anchor:
                require('id="' + anchor + '"' in read(dest), f"{path.name}: missing #{anchor}")
            count += 1
    return count


def pack(cases, resources, full, selected):
    label = PROJECT + ("-" + selected if selected else "")
    target = ROOT / "dist" / (f"{label}-full.zip" if full else f"{label}.zip")
    target.parent.mkdir(exist_ok=True)
    files = {f for f in resources.files if full or f.relative_to(ROOT).parts[0] == "assets"}
    # Include only the text files directly used by the selected records.
    for c in cases:
        for k in ("textUrl", "shortUrl"):
            if c.get(k):
                files.add(ROOT / c[k])
        for run in c["runs"]:
            if run.get("materials"):
                files.add(ROOT / run["materials"])
            for v in run["versions"]:
                if v.get("followup"):
                    files.add(ROOT / v["followup"])
    for name in ("web/reader.css", "web/reader.js"):
        files.add(ROOT / name)
    with zipfile.ZipFile(target, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=2) as z:
        for f in sorted(files):
            require(f.is_file() and f.resolve().is_relative_to(ROOT) and not f.is_symlink(), str(f))
            z.write(f, f"{label}/" + f.relative_to(ROOT).as_posix())
        z.writestr(f"{label}/index.html", render(cases, full))
        z.writestr(f"{label}/REUSE.md", read(ROOT / "REUSE.md"))
        if full:
            records = "".join(f"{sha}  {name}\n" for name, sha in resources.checksums.items()
                              if ROOT / name in files)
            z.writestr(f"{label}/SHA256SUMS", records)
    with zipfile.ZipFile(target) as z:
        require(z.testzip() is None, f"Corrupt archive {target}")
    print(target.name, f"{target.stat().st_size / 1048576:.1f} MiB")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--pack", action="store_true", help="build a local ZIP with referenced media")
    mode.add_argument("--check", action="store_true", help="validate metadata and available files only")
    parser.add_argument("--case", help="only include a named case in the ZIP or checks")
    parser.add_argument("--require-media", action="store_true", help="require all local media")
    args = parser.parse_args()
    require(not args.case or args.pack or args.check, "Use --case with --check or --pack")
    resources = Media("" if args.pack else media_base(), strict=args.require_media)
    cases = load_cases(resources, args.case)
    output = render(cases, True)
    print(f"{len(cases)} cases, {sum(len(c['runs']) for c in cases)} runs, "
          f"{check_links()} local links, {len(resources.files)} local media, "
          f"{len(resources.missing)} media not stored locally")
    if args.check:
        return
    if not args.case:
        (ROOT / "index.html").write_text(output, encoding="utf-8")
    if args.pack:
        require(not any(p.startswith("assets/") for p in resources.missing),
                "Offline ZIP needs local media. Run without --pack for the text or CDN reader.")
        pack(cases, resources, False, args.case)
        if not resources.missing and any(f.relative_to(ROOT).parts[0] == "downloads" for f in resources.files):
            pack(cases, resources, True, args.case)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, OSError) as exc:
        print("Build failed:", exc, file=sys.stderr)
        sys.exit(1)
