# 制作环境与媒体配置

Git 仓库收录提示词、作品说明、阅读页和构建脚本。成片可通过抖音链接观看。视频原文件、图片、声音、制作工程和打包产物单独存放，暂无公开下载地址。

## 阅读页如何找到素材

视频案例在 `run.json` 中填写 `douyin_url`，互动展品在 `case.json` 中填写同一字段，还可用 `video_label` 注明对比顺序。推荐使用抖音作品页地址，如 `https://www.douyin.com/video/作品ID`。也可填写 `https://v.douyin.com/` 开头的分享短链。阅读页会显示“在抖音观看”入口，点击后在新标签页打开作品。

页内播放器优先使用本地视频。缺少本地文件时，播放器可使用下方配置的 OSS 或 CDN 地址。两者都没有时，抖音链接和文字提示词仍可使用。

| 内容 | 路径示例 |
| --- | --- |
| 封面、视频和对比片段 | `assets/tianmu/gpt-6.3-astra/cover.png`、`v1.mp4`、`v2.mp4`、`compare.mp4` |
| 参考图 | `assets/tianmu/gpt-6.3-astra/reference.png` |
| 角色原图 | `assets/kunpeng/gpt-6.3-astra/eye.png` 和同目录的 `whale.png` |
| 工程压缩包 | `downloads/tianmu/v1.zip`、`downloads/tianmu/v2.zip` |

如需使用自己的 OSS 或 CDN，将文件按相同的相对路径放在可公开读取的位置。把 [media.json](media.json) 里的 `base_url` 设为公开的 HTTPS 根地址，或者仅在本次构建时设置环境变量。

```sh
XG_MEDIA_BASE_URL=https://cdn.example.com/showcase python3 scripts/build.py
```

示例域名仅演示配置格式。不要填写密钥、带签名参数的临时链接或私人凭据。构建脚本不上传内容，也不探测远程文件。对外提供地址前请检查每项公开内容，确认路径可访问。

<a id="tianmu"></a>

## 洞天石扉，訇然中开

原工程用支持 Metal 的 Mac 和 Xcode 命令行工具编译，用 FFmpeg 导出。编译脚本从 `/opt/homebrew/opt/libpng` 加载 libpng。渲染程序读取已有的仙鹤动画序列，直接导出无需 Blender。主鹤的转身动作由 Blender 生成，共 96 帧。

<a id="kunpeng"></a>

## 北冥有鱼，鲲化为鹏

Mac 上的 Metal 程序合成画面，C++ 程序合成鲸鸣、气泡声和音乐。成片右下角带有 JavaGuide 标识。

以上是原工程的制作条件。仅阅读文字和复制提示词无需这些工具。

## 校验本地文件

[SHA256SUMS](SHA256SUMS) 记录首批本地素材及工程包的摘要。运行 `python3 scripts/build.py --check` 会校验已有且列入清单的文件，缺失的媒体只计数。维护者需要核对完整素材时再加 `--require-media`。
