# 下载作品与运行工程

**看视频**　点首页海报跳到对应作品，在 GitHub 内直接播放全长预览。需要原画质时，点播放器下方的下载链接。三部短片均为优化版。[全部视频与 SHA-256 校验清单](https://github.com/Snailclimb/xg-ai-showcase/releases/tag/films)共约 386 MiB。只需下载想看的那一部。

**运行素材与完整工程包暂未发布。** 下表列出了重渲每部短片所需的文件。两版领航员号都可以直接体验。

**玩 3D**　直接打开[领航员号的两个版本](cases/interactive/navigator-station/README.md)。每个 HTML 都能独立运行，不需要先构建网站。

| 作品 | 对应原片 | 工程与素材 |
| --- | --- | --- |
| 北冥有鱼，鲲化为鹏 | 3840 × 2160 · 15 秒 | [Metal 源码](cases/video/kunpeng/runs/gpt-6.3-astra/source/) · 10 张角色和环境图、JavaGuide 标识、音频母带 |
| 洞天石扉，訇然中开 | 2268 × 1080 · 15 秒 | [Metal 源码](cases/video/tianmu/runs/gpt-6.3-astra/source/) · 7 张场景和人物图、闪电、144 帧仙鹤动画、音频母带 |
| 满船清梦压星河 | 3840 × 2160 · 12 秒 | [Metal 源码](cases/video/star-river/runs/gpt-6.3-astra/source/) · 木舟与诗人、湖岸、银河三张原图及环境声母带 |
| 领航员号国际空间站 | 1440 × 1920 · 47 秒 | [GPT-6.2 源码](cases/interactive/navigator-station/runs/gpt-6.2-astra/source/) · [GPT-6.3 源码](cases/interactive/navigator-station/runs/gpt-6.3-astra/source/) |

<a id="runtime"></a>

## 用仓库源码重渲短片

**已有完整工程 ZIP**　直接解压，按包内的 README 操作。图层、动画序列和声音已经放在工程需要的位置。

**从 GitHub 克隆或下载源码**　拿到运行素材包后，在仓库根目录用 Python 3.10 或更高版本运行对应的命令。只需取自己想改的那一部。

```sh
python3 scripts/fetch-assets.py --case kunpeng
python3 scripts/fetch-assets.py --case tianmu
python3 scripts/fetch-assets.py --case star-river
```

脚本优先读取 `downloads/<案例标识>/runtime.zip`。缺少本地包时，只会下载已标记发布的 GitHub Release 附件。发布前需要一份本地运行素材包，也可以用 `--archive` 指定其路径。

```sh
python3 scripts/fetch-assets.py --case kunpeng --archive ~/Downloads/kunpeng-gpt-6.3-astra-assets.zip
python3 scripts/fetch-assets.py --case kunpeng --check
```

整包通过 SHA-256 校验后，脚本再按各工程的 `assets.json` 核对每个文件，只补齐缺失的素材。遇到修改过的素材，脚本会停止并保留你的版本。把它移到别处后再运行即可恢复原版。`--check` 只校验已经放进源码目录的文件，不联网。素材齐备后，在上表对应的源码目录按说明渲染。

<a id="tianmu"></a>

## 洞天石扉，訇然中开

原工程用支持 Metal 的 Mac 和 Xcode 命令行工具编译，用 FFmpeg 导出。编译脚本从 `/opt/homebrew/opt/libpng` 加载 libpng。渲染程序读取已有的仙鹤动画序列，直接导出无需 Blender。主鹤的转身动作由 Blender 生成，共 96 帧。

<a id="kunpeng"></a>

## 北冥有鱼，鲲化为鹏

Mac 上的 Metal 程序合成画面，C++ 程序合成鲸鸣、气泡声和音乐。成片右下角带有 JavaGuide 标识。

<a id="star-river"></a>

## 满船清梦压星河

本地阅读页可切换初版和优化版，也可以上下同步对比全部 12 秒。4K 原片、仓库源码和运行素材对应优化版。用支持 Metal 的 Mac、Xcode 命令行工具和 FFmpeg 渲染，环境音由 C++ 合成。只想看指尖触水或镜头翻转，可以按[源码说明](cases/video/star-river/runs/gpt-6.3-astra/source/README.md)单独预览几帧。

<a id="navigator-station"></a>

## 领航员号国际空间站

两版都无需下载运行素材包。可直接打开仓库里的离线展品，也可以在上表对应的源码目录使用 Node.js 22.12 或更高版本，依次执行 `npm install`、`npm run build:wall`，再打开生成的 `dist-wall/index.html`。

<a id="releases"></a>

## 维护者如何准备附件

[media.json](media.json) 按案例登记附件。`source` 是 `downloads/<案例标识>/` 下的文件名，`asset` 是 Release 标签和公开文件名。仅将核实过的文件加入清单，并把本地文件的 SHA-256 写入 [SHA256SUMS](SHA256SUMS)。

| 标签 | 本地输出 | 内容 |
| --- | --- | --- |
| `films` | `dist/releases/films/` | 高清原片和空间站对比视频 |
| `projects` | `dist/releases/projects/` | 可重新构建的工程 ZIP |
| `assets` | `dist/releases/assets/` | 按工程相对路径组织的运行素材 ZIP，仅含 PNG 和 WAV |

每个运行素材包在配置里用 `run` 指明模型目录。把需要的 PNG 和 WAV 放到 `source/` 下工程实际读取的位置，按相对路径在 `assets.json` 里记录各文件的 SHA-256，例如[鲲鹏清单](cases/video/kunpeng/runs/gpt-6.3-astra/source/assets.json)。同一案例收录多个素材包时，下载脚本可用 `--run` 选择版本。

素材齐备后，运行 `python3 scripts/build.py --pack-assets --case kunpeng` 重建这一题的运行素材包。脚本只收录清单中的文件，校验通过后更新 `downloads/kunpeng/runtime.zip`。将打印的整包摘要更新到根目录的 `SHA256SUMS`。

在仓库根目录执行以下命令。脚本会核对整包与每个成员，拒绝多余或缺失的文件。每组附件同目录都有一份 `SHA256SUMS`。

```sh
python3 scripts/build.py --check --require-media
python3 scripts/build.py --releases
```

发布前逐项核对素材来源、可分享范围和隐私信息。手动把相应文件和校验清单附到同名 GitHub Release，确认能下载后，在对应条目加入 `"published": true`。执行 `python3 scripts/build.py --sync-links` 更新首页和作品页，再重新构建阅读页。原片下载按钮使用 Markdown 引用，例如 `[kunpeng-video]`。在需要的 README 末尾保留一行 `[kunpeng-video]: URL`，同步时会用第一份已发布的原片地址替换 URL。撤下原片前先移除对应引用，再移除发布标记并重新同步。

### 在 README 里直接播放

用 H.264 和 AAC 导出全长 MP4 预览，每个文件控制在 10 MB 以内。在 GitHub 网页编辑器里把预览拖进 README，保留生成的 `https://github.com/user-attachments/assets/…` 地址，单独占一行，前后各空一行。保存后验证未登录也可播放。

同一个地址可以用在首页和作品页。在 `media.json` 对应的原片条目中填写 `preview`，阅读器就能使用同一份预览。高清原片仍由 Releases 提供下载。不要把预览 MP4 提交进 Git。

## 生成 Pages 和离线包

- `python3 scripts/build.py --pages` 在 `dist/pages/` 生成站点。只复制阅读页、海报、提示词、离线展品和复用说明。本地 MP4、图层及工程包不会进入站点。
- 发布站点时，按 [GitHub Pages 工作流说明](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)在仓库的 **Settings → Pages** 中选择 **GitHub Actions**，从 **Actions** 手动运行 [Publish showcase to GitHub Pages](.github/workflows/pages.yml)。确认页面可访问后，将站点根地址填入 `pages_url`，再运行 `--sync-links` 添加在线体验入口。
- `python3 scripts/build.py --pack` 在 `dist/` 生成轻量包，含本地视频预览和两版 3D 展品。原片、完整工程和运行素材齐备时还会生成完整版。加 `--case navigator-station` 只打包空间站。
- `python3 scripts/build.py --check` 校验本地链接、展品和已有媒体的摘要。没有大文件也能检查，需核对全套素材时加 `--require-media`。

## 阅读页如何找到素材

页内播放器优先使用本地预览。缺少本地预览时，可以配置下方的 OSS 或 CDN。两者都没有时，点击海报可以在线播放 GitHub 附件。提示词仍可离线阅读。

原片下载优先使用 `downloads/<案例标识>/` 下的文件，找不到时使用 `media.json` 中已发布的 `films/` 附件。互动展品可在 `case.json` 的 `video_label` 字段注明对比顺序。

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
