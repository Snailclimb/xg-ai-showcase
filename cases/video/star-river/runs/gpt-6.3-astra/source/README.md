# 满船清梦压星河 · 优化版

[作品介绍](../README.md) · [3 张原图的提示词](../image-prompts.json)

## 重新渲染

在支持 Metal 的 Mac 上准备 Xcode 命令行工具、Python 3.10+ 和支持 libx264、AAC 的 FFmpeg。仓库版脚本去掉了原工程中指向特定 Homebrew 版本的路径，默认使用 `ffmpeg`，也可将环境变量 `FFMPEG` 设为可执行文件的路径。

[运行素材包](../../../../../../DOWNLOADS.md#runtime)（[文件清单](assets.json)）包含木舟与诗人、湖岸、银河三张 PNG，以及环境声母带 `sound/lake.wav`。素材尚未发布时，把本地包放在 `downloads/star-river/runtime.zip`，或在第一条命令末尾加 `--archive ./runtime.zip`。在仓库根目录运行以下命令。

```sh
python3 scripts/fetch-assets.py --case star-river
cd cases/video/star-river/runs/gpt-6.3-astra/source
bash render.sh
```

[导出脚本](render.sh) 会先编译，再生成 `满船清梦压星河（优化版）.mp4`。全片 12 秒，3840 × 2160，每秒 24 帧，共 288 帧。

## 单独预览几帧

在当前 `source/` 目录运行以下命令。[预览脚本](preview.sh) 的前三项参数依次是宽度、每帧采样数和第一个帧号，后面可继续追加帧号。帧号从 0 开始。

```sh
bash build.sh
bash preview.sh 1280 8 0 87 98 130 171 219 287
```

图片按指定顺序写入 `test/frame00.png`、`test/frame01.png` 等文件。仓库版脚本在导出成片或预览前会检查同名文件，重复运行前请先移走之前的输出。

## 源码导读

- [lake.mm](src/lake.mm) 载入三张贴图，建立网格，调度逐帧渲染。
- [lake.metal](src/lake.metal) 控制镜头翻转、指尖触水、倒影和船底的两道星痕。
- [lake.cpp](sound/lake.cpp) 合成风声、虫鸣和水声。渲染直接使用母带，单独运行声音程序会重写当前目录的 `lake.wav`。
