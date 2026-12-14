"""Build an offline reader and optional download bundles using only Python 3.10+."""
import argparse
import copy
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile
from urllib.parse import quote, urlsplit
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PROJECT = "xg-ai-showcase"


def read(path):
    return path.read_text(encoding="utf-8").strip()


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha256(stream):
    sha = hashlib.sha256()
    for block in iter(lambda: stream.read(1024 * 1024), b""):
        sha.update(block)
    return sha.hexdigest()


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


def public_base(url):
    url = url.strip().rstrip("/")
    if url:
        parts = urlsplit(url)
        require(parts.scheme == "https" and parts.hostname and "@" not in parts.netloc
                and not any(c in url for c in "<>()|\"'")
                and "?" not in url and "#" not in url and chr(92) not in url and
                not any(c.isspace() for c in url), "Use a public HTTPS media base URL without credentials or query parameters")
    return url


class Media:
    """Resolve only referenced paths. Never fetch, sync or publish anything."""
    def __init__(self, base, strict=False, public=False):
        self.base = base
        self.strict = strict
        self.public = public
        self.files = set()
        self.missing = set()
        self.checksums = {}
        for line in read(ROOT / "SHA256SUMS").splitlines():
            digest, rel = line.split(maxsplit=1)
            require(re.fullmatch("[a-f0-9]{64}", digest) and rel not in self.checksums, rel)
            self.checksums[rel] = digest

    def verify(self, file, required=False):
        rel = file.relative_to(ROOT).as_posix()
        require(not required or rel in self.checksums, f"No SHA-256 for {rel}")
        if rel in self.checksums and file not in self.files:
            with file.open("rb") as stream:
                require(sha256(stream) == self.checksums[rel], f"Checksum mismatch: {rel}")

    def resolve(self, directory, name, *, release=False):
        require(isinstance(name, str) and re.fullmatch(r"[a-zA-Z0-9_./-]+", name)
                and ".." not in name and not name.startswith(("/", ".")), f"Invalid media path: {name}")
        file = directory / name
        rel = file.relative_to(ROOT).as_posix()
        require(file.resolve().is_relative_to(ROOT) and file.resolve() == file and
                rel.startswith(("assets/", "downloads/")), f"Unsafe path: {rel}")
        if self.public or not file.is_file():
            require(not self.strict, f"Missing media: {rel}")
            self.missing.add(rel)
            return self.base + "/" + quote(rel) if self.base and not release else None
        require(file.stat().st_size, f"Empty media: {rel}")
        self.verify(file, required=release)
        self.files.add(file)
        return rel


def runtime_manifest(slug, entry):
    """The same allowlist controls both staging a Release and restoring an engine's inputs."""
    run = entry["run"]
    require(re.fullmatch(r"[a-z0-9-]+", slug) and re.fullmatch(r"[a-z0-9][a-z0-9.-]*", run)
            and re.fullmatch(r"assets/[\w.-]+\.zip", entry["asset"])
            and re.fullmatch(r"[\w-][\w.-]*\.zip", entry["source"]), "Invalid asset pack")
    folder = ROOT / "cases/video" / slug / "runs" / run / "source"
    require(folder.resolve() == folder, f"Unsafe source directory: {folder}")
    files = json.loads(read(ROOT / local(folder, "assets.json")))
    require(isinstance(files, dict) and files, f"{slug}: empty asset manifest")
    for name, digest in files.items():
        require(re.fullmatch(r"(?:[\w-]+/)*[\w-][\w.-]*\.(png|wav)", name)
                and re.fullmatch("[a-f0-9]{64}", digest), f"Invalid asset: {name}")
    return folder, files


def verify_runtime(archive, files):
    require(sorted(archive.namelist()) == sorted(files), "ZIP entries differ from assets.json")
    require(sum(item.file_size for item in archive.infolist()) < 2**31, "Unpacked assets exceed 2 GiB")
    for info in archive.infolist():
        mode = (info.external_attr >> 16) & 0o170000
        require(mode in (0, 0o100000), f"Invalid member: {info.filename}")
        with archive.open(info) as stream:
            require(sha256(stream) == files[info.filename], f"Bad asset hash: {info.filename}")


def pack_assets(settings, slug):
    entries = [e for e in settings["releases"].get(slug, []) if e["asset"].startswith("assets/")]
    require(entries, f"No runtime pack for {slug}")
    for entry in entries:
        folder, files = runtime_manifest(slug, entry)
        target = ROOT / "downloads" / slug / entry["source"]
        require(target.resolve() == target, f"Unsafe output: {target}")
        target.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=target.parent) as temp:
            path = Path(temp) / target.name
            with zipfile.ZipFile(path, "w") as archive:
                for name in sorted(files):
                    src = folder / name
                    require(src.resolve() == src and src.is_file(), f"Missing or unsafe: {src}")
                    # Fixed metadata and stored PNG/WAV bytes produce a stable archive hash.
                    info = zipfile.ZipInfo(name)
                    info.create_system, info.external_attr = 3, 0o100644 << 16
                    with src.open("rb") as data, archive.open(info, "w") as destination:
                        shutil.copyfileobj(data, destination)
            with zipfile.ZipFile(path) as archive:
                verify_runtime(archive, files)
            with path.open("rb") as stream:
                digest = sha256(stream)
            path.replace(target)
        print(f"{digest}  {target.relative_to(ROOT).as_posix()}")


def load_downloads(settings, cases, resources, selected):
    repo = settings["repository"]
    require(re.fullmatch(r"[\w-]+/[\w.-]+", repo), "Invalid GitHub repository")
    seen = set()
    by_id = {c["id"]: c for c in cases}
    for slug, entries in settings["releases"].items():
        if selected and slug != selected:
            continue
        require(slug in by_id, f"Unknown release case: {slug}")
        for entry in entries:
            name, asset = entry["source"], entry["asset"]
            require(re.fullmatch(r"[\w.-]+", name) and Path(name).suffix == Path(asset).suffix
                    and re.fullmatch(r"(?:films/[\w.-]+\.mp4|(?:projects|assets)/[\w.-]+\.zip)", asset)
                    and asset not in seen and entry["label"].strip()
                    and isinstance(entry.get("published", False), bool), f"Invalid or duplicate asset: {asset}")
            seen.add(asset)
            path = ROOT / "downloads" / slug / name
            require(path.relative_to(ROOT).as_posix() in resources.checksums,
                    f"Missing SHA-256 for {name}")
            url = resources.resolve(path.parent, name, release=True)
            if asset.startswith("assets/"):
                _, files = runtime_manifest(slug, entry)
                if path in resources.files:
                    with zipfile.ZipFile(path) as archive:
                        verify_runtime(archive, files)
            remote = f"https://github.com/{repo}/releases/download/{asset}" if entry.get("published") else None
            if url or remote:
                item = {"label": entry["label"], "url": url or remote}
                if asset.startswith("films/") and "film" not in by_id[slug]:
                    if "preview" in entry:
                        preview = entry["preview"]
                        require(isinstance(preview, str) and re.fullmatch(
                            r"https://github\.com/user-attachments/assets/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}",
                            preview), f"Invalid preview URL for {slug}")
                        by_id[slug]["preview"] = preview
                    by_id[slug]["film"] = item
                    if remote:
                        item["remote"] = remote
                else:
                    by_id[slug].setdefault("downloads", []).append(item)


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
        poster = ROOT / "docs/posters" / (slug + ".svg")
        if poster.is_file():
            case["poster"] = local(poster.parent, poster.name)
        case["prompt"] = read(ROOT / case["textUrl"])
        require(case["prompt"], f"{meta}: empty prompt")
        if kind == "interactive":
            require(isinstance(case.get("video_label", ""), str), f"{meta}: invalid video_label")
            scenes = case.get("scenes", [])
            require(isinstance(scenes, list) and all(isinstance(s, str) and s.strip() for s in scenes),
                    f"{meta}: invalid scenes")
            for demo in case.get("demos", []):
                require(demo["model"].strip() and re.fullmatch(r"demos/[\w.-]+\.html", demo["file"]),
                        f"{meta}: invalid demo")
                demo["file"] = local(case_dir, demo["file"])
                if "run" in demo:
                    require(re.fullmatch(r"[a-z0-9][a-z0-9.-]*", demo["run"]), "Invalid demo run")
                    local(case_dir, f"runs/{demo['run']}/source/README.md")
                file = ROOT / demo["file"]
                resources.verify(file, required=True)
                demo["kb"] = round(file.stat().st_size / 1024)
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
            c.pop("downloads", None)
            # Preview ZIPs omit original MP4s. Keep only verified Release links.
            film = c.pop("film", None)
            if film and film.get("remote"):
                c["film"] = {"label": film["label"], "url": film["remote"]}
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


def markdown_files():
    # A local npm install can add thousands of third-party Markdown files.
    for folder, directories, names in os.walk(ROOT):
        skip = {".git", "node_modules", "dist-wall", ".vite-cache", ".cache"}
        if Path(folder) == ROOT:
            skip.update({"dist", "downloads", "assets", "covers"})
        directories[:] = [d for d in directories if d not in skip]
        yield from (Path(folder) / name for name in names if name.endswith(".md"))


def check_links():
    count = 0
    for path in markdown_files():
        body = re.sub(r"\x60{3}.*?\x60{3}", "", read(path), flags=re.S)
        for href in re.findall(r"\]\(([^)]+)\)", body):
            if href.startswith(("https://", "http://", "#")):
                continue
            name, _, anchor = href.partition("#")
            dest = (path.parent / name).resolve()
            if name.endswith("/"):
                dest = (dest / "README.md").resolve()
            require(dest.is_relative_to(ROOT) and dest.is_file(), f"{path.name}: broken {href}")
            if anchor:
                require('id="' + anchor + '"' in read(dest), f"{path.name}: missing #{anchor}")
            count += 1
    return count


def reader_files(cases):
    # The same allowlist is used by Pages and offline ZIPs.
    files = {ROOT / name for name in ("web/reader.css", "web/reader.js", "REUSE.md")}
    for c in cases:
        for k in ("textUrl", "shortUrl", "poster"):
            if c.get(k):
                files.add(ROOT / c[k])
        for demo in c.get("demos", []):
            files.add(ROOT / demo["file"])
        for run in c["runs"]:
            if run.get("materials"):
                files.add(ROOT / run["materials"])
            for v in run["versions"]:
                if v.get("followup"):
                    files.add(ROOT / v["followup"])
    return files


def write_output(out, copies, texts):
    # Never silently include a stale attachment or an unrelated file in a public directory.
    allowed = copies.keys() | texts.keys()
    require(out.resolve() == out, f"Unsafe directory: {out}")
    for item in out.rglob("*"):
        require(not item.is_symlink() and (item.is_dir() or item in allowed or item.name == ".DS_Store"),
                f"Unexpected file in output directory: {item}")
    for target in sorted(allowed):
        target.parent.mkdir(parents=True, exist_ok=True)
        if target in copies:
            source = copies[target]
            require(source.is_file() and source.resolve() == source, f"Unsafe source: {source}")
            shutil.copyfile(source, target)
        else:
            target.write_text(texts[target], encoding="utf-8")


def build_pages(cases):
    out = ROOT / "dist/pages"
    copies = {}
    for source in reader_files(cases):
        require(source.suffix in {".html", ".css", ".js", ".json", ".txt", ".md", ".svg"}, str(source))
        copies[out / source.relative_to(ROOT)] = source
    write_output(out, copies, {out / "index.html": render(cases, True)})
    print("Pages preview:", out / "index.html")


def prepare_releases(settings, resources):
    out = ROOT / "dist/releases"
    copies, sums = {}, {}
    for slug, entries in settings["releases"].items():
        for entry in entries:
            src = ROOT / "downloads" / slug / entry["source"]
            dest = out / entry["asset"]
            require(src in resources.files and src.stat().st_size < 2**31, f"Missing or oversized: {src}")
            digest = resources.checksums[src.relative_to(ROOT).as_posix()]
            copies[dest] = src
            sums.setdefault(dest.parent, []).append(f"{digest}  {dest.name}\n")
    write_output(out, copies, {folder / "SHA256SUMS": "".join(sorted(lines))
                               for folder, lines in sums.items()})
    for folder, lines in sums.items():
        print(f"{folder.name}: {len(lines)} attachments")


def sync_links(cases, pages_url):
    """Update only marked Markdown blocks, using explicitly published URLs."""
    for case in cases:
        slug = case["id"]
        marker = f"<!-- showcase:{slug} -->"
        end = "<!-- /showcase -->"
        folder = (ROOT / case["textUrl"]).parent
        film = case.get("film")
        paths = [ROOT / "README.md", folder / "README.md", *folder.glob("runs/*/README.md")]
        for path in paths:
            original = body = path.read_text(encoding="utf-8")
            ref = f"[{slug}-video]"
            linked = f"]{ref}" in body
            if linked:
                require(film, f"{path}: remove {ref} links before unpublishing the film")
                body, count = re.subn(rf"^{re.escape(ref)}: .*", f"{ref}: {film['url']}", body, flags=re.M)
                require(count == 1, f"{path}: expected one {ref} definition")
            if marker not in body:
                if body != original:
                    path.write_text(body, encoding="utf-8")
                continue
            lines = [marker]
            if case.get("demos"):
                online = " 在线体验 |" if pages_url else ""
                sources = any("run" in d for d in case["demos"])
                heading = f"| 模型 |{online} 离线单文件 |" + (" 工程源码 |" if sources else "")
                lines.extend(["", heading, "|" + " --- |" * (heading.count("|") - 1)])
                for demo in case["demos"]:
                    file = demo["file"]
                    href = (ROOT / file).relative_to(path.parent).as_posix()
                    launch = f" [打开 3D]({pages_url}/{file}) |" if pages_url else ""
                    row = f"| {demo['model']} |{launch} [HTML · {demo['kb']} KiB]({href}) |"
                    if "run" in demo:
                        source = folder / "runs" / demo["run"] / "source"
                        row += f" [查看源码]({source.relative_to(path.parent).as_posix()}/) |"
                    elif sources:
                        row += " — |"
                    lines.append(row)
            links = [f"[{item['label']}]({item['url']})" for item in case.get("downloads", [])]
            if film and not linked:
                links.insert(0, f"[{film['label']}]({film['url']})")
            if links:
                lines.extend(["", "**下载**　" + " · ".join(links)])
            if len(lines) > 1:
                lines.append("")
            lines.append(end)
            before, _, rest = body.partition(marker)
            block, found, after = rest.partition(end)
            require(found and "<!-- showcase:" not in block and marker not in after, f"Bad marker: {path}")
            updated = before + "\n".join(lines) + after
            if updated != original:
                path.write_text(updated, encoding="utf-8")


def pack(cases, resources, full, selected):
    label = PROJECT + ("-" + selected if selected else "")
    target = ROOT / "dist" / (f"{label}-full.zip" if full else f"{label}.zip")
    target.parent.mkdir(exist_ok=True)
    files = reader_files(cases)
    files.update(f for f in resources.files if full or f.relative_to(ROOT).parts[0] == "assets")
    with zipfile.ZipFile(target, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=2) as z:
        for f in sorted(files):
            require(f.is_file() and f.resolve().is_relative_to(ROOT) and not f.is_symlink(), str(f))
            z.write(f, f"{label}/" + f.relative_to(ROOT).as_posix())
        z.writestr(f"{label}/index.html", render(cases, full))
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
    mode.add_argument("--pages", action="store_true", help="build a public reader without private media")
    mode.add_argument("--releases", action="store_true", help="stage release attachments locally")
    mode.add_argument("--pack-assets", action="store_true", help="package the verified inputs of --case")
    mode.add_argument("--sync-links", action="store_true", help="refresh published links in READMEs")
    parser.add_argument("--case", help="only include a named case in the ZIP or checks")
    parser.add_argument("--require-media", action="store_true", help="require all local media")
    args = parser.parse_args()
    settings = json.loads(read(ROOT / "media.json"))
    if args.pack_assets:
        require(args.case, "Use --pack-assets with --case")
        return pack_assets(settings, args.case)
    require(not args.case or args.pack or args.check, "Use --case with --check, --pack or --pack-assets")
    public = args.pages or args.sync_links
    require(not (public and args.require_media), "Public builds never use local media")
    base = public_base(os.getenv("XG_MEDIA_BASE_URL", settings["base_url"]))
    pages_url = public_base(settings["pages_url"])
    resources = Media("" if args.pack or args.releases else base, strict=args.require_media, public=public)
    cases = load_cases(resources, args.case)
    load_downloads(settings, cases, resources, args.case)
    if args.sync_links:
        sync_links(cases, pages_url)
    print(f"{len(cases)} cases, {sum(len(c['runs']) for c in cases)} runs, "
          f"{check_links()} local links, {len(resources.files)} local media, "
          f"{len(resources.missing)} skipped or missing media")
    if args.check or args.sync_links:
        return
    if args.pages:
        return build_pages(cases)
    if args.releases:
        return prepare_releases(settings, resources)
    if not args.case:
        (ROOT / "index.html").write_text(render(cases, True), encoding="utf-8")
    if args.pack:
        require(not any(p.startswith("assets/") for p in resources.missing),
                "Offline ZIP needs local media. Run without --pack for the text or CDN reader.")
        pack(cases, resources, False, args.case)
        if not resources.missing and any(f.relative_to(ROOT).parts[0] == "downloads" for f in resources.files):
            pack(cases, resources, True, args.case)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, OSError, zipfile.BadZipFile) as exc:
        print("Build failed:", exc, file=sys.stderr)
        sys.exit(1)
