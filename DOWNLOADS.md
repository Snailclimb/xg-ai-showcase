# 制作环境与媒体配置

Git 仓库收录提示词、实测记录、阅读页和构建脚本。视频、图片、声音、制作工程和打包产物单独存放，目前没有公开下载地址。

## 阅读页如何找到素材

每份 `run.json` 都记录了这次实测所用的文件名。构建时优先使用本地文件。没有文件时，只有配置了公开的媒体地址才生成远程链接。两者都没有时，仍可以阅读、复制和下载文字提示词。

| 内容 | 路径示例 |
| --- | --- |
| 封面、两轮成片和对比视频 | `assets/tianmu/gpt-6.3-astra/cover.png`、`v1.mp4`、`v2.mp4`、`compare.mp4` |
| 第二轮追问附图 | `assets/tianmu/gpt-6.3-astra/reference.png` |
| 角色原图 | `assets/kunpeng/gpt-6.3-astra/eye.png` 和同目录的 `whale.png` |
| 工程压缩包 | `downloads/tianmu/v1.zip`、`downloads/tianmu/v2.zip` |

如需使用自己的 OSS 或 CDN，将文件按相同的相对路径放在可公开读取的位置。把 [media.json](media.json) 里的 `base_url` 设为公开的 HTTPS 根地址，或者仅在本次构建时设置环境变量。

```sh
XG_MEDIA_BASE_URL=https://cdn.example.com/showcase python3 scripts/build.py
```

示例域名仅演示配置格式。不要填写密钥、带签名参数的临时链接或私人凭据。构建脚本不上传内容，也不探测远程文件。对外提供地址前请检查每项公开内容，确认路径可访问。

<a id="tianmu"></a>

## 洞天石扉，訇然中开

两版都用支持 Metal 的 Mac 和 Xcode 命令行工具编译，用 FFmpeg 导出。编译脚本从 `/opt/homebrew/opt/libpng` 加载 libpng。渲染程序读取已有的仙鹤动画序列，直接导出无需 Blender。主鹤的转身动作由 Blender 生成，共 96 帧。

<a id="kunpeng"></a>

## 北冥有鱼，鲲化为鹏

Mac 上的 Metal 程序合成画面，C++ 程序合成鲸鸣、气泡声和音乐。两版使用相同的 10 张素材和音频母带，第二版另加 JavaGuide 标识。

以上是原工程的制作条件。仅阅读文字和复制提示词无需这些工具。

## 校验本地文件

[SHA256SUMS](SHA256SUMS) 记录首批本地素材及工程包的摘要。运行 `python3 scripts/build.py --check` 会校验已有且列入清单的文件，缺失的媒体只计数。维护者需要核对完整素材时再加 `--require-media`。
