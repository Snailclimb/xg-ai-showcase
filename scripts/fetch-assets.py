"""Restore only verified media files for one video, without touching source code."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile
from urllib.request import urlopen
import zipfile

from build import ROOT, Media, read, require, runtime_manifest, sha256, verify_runtime


def download(url, destination):
    with urlopen(url, timeout=60) as response, destination.open("xb") as out:
        require(response.geturl().startswith("https://"), "素材地址必须使用 HTTPS")
        for block in iter(lambda: response.read(1024 * 1024), b""):
            require(out.tell() + len(block) < 2**31, "素材包过大")
            out.write(block)


def restore(slug, run=None, archive=None, check=False):
    config = json.loads(read(ROOT / "media.json"))
    entries = config["releases"].get(slug)
    require(entries is not None, f"没有登记这个案例：{slug}")
    packs = [e for e in entries if e["asset"].startswith("assets/")]
    if not packs:
        print(f"{slug} 无需单独的运行素材包。")
        return
    if run:
        packs = [p for p in packs if p["run"] == run]
    require(len(packs) == 1, "请用 --run 指定一个已登记的模型版本")
    entry = packs[0]
    folder, files = runtime_manifest(slug, entry)
    missing = []
    for name, digest in files.items():
        dest = folder / name
        require(dest.resolve() == dest, f"不允许链接路径：{dest}")
        if not dest.exists():
            missing.append(name)
            continue
        require(dest.is_file(), f"目标不是普通文件：{dest}")
        with dest.open("rb") as stream:
            require(sha256(stream) == digest, f"保留已修改的文件，请先备份并移走：{dest}")
    if not missing:
        print(f"{slug} 的 {len(files)} 个素材均已通过校验。")
        return
    require(not check, f"{slug} 缺少 {len(missing)} 个素材，首个为 {missing[0]}")
    default = ROOT / "downloads" / slug / entry["source"]
    expected = Media("").checksums[default.relative_to(ROOT).as_posix()]
    # Stage on the destination filesystem so each file can be installed without clobbering edits.
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        package = archive or default
        if not archive and not default.exists():
            require(entry.get("published") is True,
                    f"素材包尚未发布。请将本地素材包放在 {default} 或用 --archive 指定。")
            repo = config["repository"]
            require(re.fullmatch(r"[\w-]+/[\w.-]+", repo), "GitHub 仓库名无效")
            package = Path(tmp) / "runtime.zip"
            download(f"https://github.com/{repo}/releases/download/{entry['asset']}", package)
        with package.open("rb") as stream:
            require(sha256(stream) == expected, f"素材包 SHA-256 不匹配：{package.name}")
            with zipfile.ZipFile(stream) as pack:
                verify_runtime(pack, files)
                for index, name in enumerate(missing):
                    staged = Path(tmp) / str(index)
                    with pack.open(name) as src, staged.open("xb") as dst:
                        shutil.copyfileobj(src, dst)
        for index, name in enumerate(missing):
            target = folder / name
            require(target.resolve() == target, f"不允许链接路径：{target}")
            target.parent.mkdir(parents=True, exist_ok=True)
            os.link(Path(tmp) / str(index), target)
    print(f"{slug} 已补齐 {len(missing)} 个素材，跳过 {len(files) - len(missing)} 个已校验文件。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--case", required=True, help="案例标识，如 kunpeng")
    parser.add_argument("--run", help="同一案例有多个素材包时指定模型版本")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--archive", type=Path, help="从指定的运行素材 ZIP 离线恢复")
    mode.add_argument("--check", action="store_true", help="只检查已放入源码目录的素材，不下载或写入")
    args = parser.parse_args()
    try:
        restore(args.case, args.run, args.archive, args.check)
    except (ValueError, KeyError, OSError, zipfile.BadZipFile) as exc:
        print("素材检查失败 —", exc, file=sys.stderr)
        sys.exit(1)
