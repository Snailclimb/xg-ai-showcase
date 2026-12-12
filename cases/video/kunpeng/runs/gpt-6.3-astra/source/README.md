# 北冥有鱼，鲲化为鹏 · JavaGuide 优化版

[作品介绍](../README.md) · [10 张图层的提示词](../image-prompts.txt)

## 重新渲染

在支持 Metal 的 Mac 上准备 Xcode 命令行工具、Python 3.10+ 和 FFmpeg。FFmpeg 需要支持 libx264、AAC 和 h264_metadata，可用环境变量 `FFMPEG` 指定可执行文件。

[运行素材包](../../../../../../DOWNLOADS.md#runtime)（[文件清单](assets.json)）包含 10 张角色与环境图、`JavaGuide.png` 和立体声母带 `mix.wav`。

用仓库源码重渲时，从根目录执行以下命令。素材尚未发布时，先把本地素材包放在 `downloads/kunpeng/runtime.zip`，也可以在第一条命令末尾加 `--archive ./runtime.zip`。如果拿到的是完整工程 ZIP，解压后按包内 README 独立重渲即可。

```sh
python3 scripts/fetch-assets.py --case kunpeng
cd cases/video/kunpeng/runs/gpt-6.3-astra/source
bash render.sh
```

[导出脚本](render.sh) 生成 `movie.mp4`，3840 × 2160，每秒 24 帧，共 15 秒。已有同名成片时，先将它移走。

本机复核时，仓库源码和完整工程分别重渲的画面与发布用原片都有细微差异。请用清单校验输入素材，重渲的 MP4 不保证与原片逐字节相同。

## 源码导读

- [main.mm](main.mm) 读取 PNG，按帧调度 Metal 渲染。
- [film.metal](film.metal) 控制镜头、鲲鹏变形、海水和云层。`wordmark` 函数把来自 JavaGuide 官网的标识叠在画面右下角。
- [score.cpp](score.cpp) 合成配乐和环境声。导出脚本直接读取现成的母带。单独运行声音合成程序会重写 `mix.wav`。
