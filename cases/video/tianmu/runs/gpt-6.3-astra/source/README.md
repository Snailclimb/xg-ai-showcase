# 洞天石扉，訇然中开 · 仙界优化版

[作品介绍](../README.md) · [7 张图层的提示词](../image-prompts.json)

## 重新渲染

在支持 Metal 的 Mac 上准备 Xcode 命令行工具、Python 3.10+、libpng 和 FFmpeg。[编译脚本](compile.sh) 默认从 `/opt/homebrew/opt/libpng` 加载 libpng。安装位置不同时，调整脚本里的 `-I` 和 `-L` 路径。FFmpeg 需要支持 libx264、AAC 和 h264_metadata，可用环境变量 `FFMPEG` 指定可执行文件。

[运行素材包](../../../../../../DOWNLOADS.md#runtime)（[文件清单](assets.json)）包含 7 张场景和人物图、闪电图层、两组仙鹤动画序列和音频母带，直接导出无需安装 Blender。

用仓库源码重渲时，从根目录执行以下命令。素材尚未发布时，先把本地素材包放在 `downloads/tianmu/runtime.zip`，也可以在第一条命令末尾加 `--archive ./runtime.zip`。如果拿到的是完整工程 ZIP，解压后按包内 README 独立重渲即可。

```sh
python3 scripts/fetch-assets.py --case tianmu
cd cases/video/tianmu/runs/gpt-6.3-astra/source
zsh export.sh
```

[默认导出](export.sh) 生成 `tianmu-rebuild.mp4`，2268 × 1080，每秒 24 帧，共 15 秒。已有同名成片时，先将它移走。[带 JavaGuide 字标的版本](export-javaguide.sh) 还需要 FFmpeg 的 drawtext 滤镜和系统字体 Georgia Bold。

仓库版导出脚本省去了原工程在本机缓存里查找 FFmpeg 的步骤。如果终端里的 `ffmpeg` 不可用，请设置 `FFMPEG` 指向可执行文件。

## 源码导读

- [render.mm](render.mm) 载入图层并调度渲染。[tianmu.metal](tianmu.metal) 控制镜头、光照、云雾和瀑布。
- [crane.py](crane/crane.py) 生成 48 帧侧飞序列，[flight.py](heroFlight/flight.py) 生成 96 帧主鹤转身序列。二者都使用 Blender。
- [flash.cpp](bolt/flash.cpp) 生成闪电，[score.cpp](audio/score.cpp) 合成配乐和环境声。单独重建这些素材会覆盖原文件，建议在副本中操作。
