# 分享你的 AI 作品

一份作品写清三件事就够了。

1. **提示词**。贴出实际使用的原文。如果用到了参考图，可以用一句话说明画面。
2. **模型**。写明客户端、模型名称和关键设置。
3. **最终效果**。挑一个画面细节来写，比如“镜头拉远，鲸鱼还没有鲲的瞳孔大”。

仓库收录提示词、说明、代码、轻量 SVG 海报和可离线运行的单文件展品。大文件通过 GitHub Releases 单独发布。投稿时请先保留这些大文件，注明大小和可分享的范围。提交前核对[复用范围](REUSE.md)，去除本机路径、账号信息和密钥。

## 给已有题目添加作品

以 `tianmu` 为例，给作品取一个英文目录名，如 `my-model-01`。

- 在 `cases/video/tianmu/runs/my-model-01/` 下添加 `README.md` 和 `run.json`。沿用题目里的 `prompt.txt`，如果提示词不同，可以另建题目。
- 在题目页的表格里补上作品链接和成片规格。阅读页会自动列出可切换的模型。
- 原片由维护者按[附件说明](DOWNLOADS.md#releases)登记到 `media.json`。发布后可在首页和作品页链接对应的 MP4。需要内嵌播放器时，参照[全长预览说明](DOWNLOADS.md#releases)添加轻量视频附件。
- 如需在本地播放，将封面和成片放在 `assets/tianmu/my-model-01/` 下，文件名与配置一致即可。

下面是一份 `run.json` 示例，日期和内容请按实际情况填写。

```json
{
  "client": "客户端",
  "model": "模型名称",
  "date": "YYYY-MM-DD",
  "effort": "未知",
  "cover": "cover.png",
  "versions": [{"name": "成片", "file": "final.mp4"}],
  "description": "说明一个能在成片里核对的细节。"
}
```

## 新增一道视频题

在 `cases/video/<题目标识>/` 添加 `case.json`、`prompt.txt` 和面向读者的 `README.md`。参照[《满船清梦压星河》的配置](cases/video/star-river/case.json)填写标题、原作、时长和画面设想。只提供完整提示词时删去 `short`。没有收录成片的题目会显示为开放题。新增题目后，给首页补一个入口。

## 新增互动展品

参考[领航员号](cases/interactive/navigator-station/case.json)，每个版本在 `demos` 中注明模型和相对路径。HTML 放在该案例的 `demos/` 下，文件名带上模型版本。确认断网可打开、无外部脚本和私人凭据，保留依赖的许可声明，更新 [SHA256SUMS](SHA256SUMS)。

在首页和题目页的对应位置添加 `<!-- showcase:题目标识 -->` 和 `<!-- /showcase -->`，中间的表格和下载入口由 `python3 scripts/build.py --sync-links` 生成。原片、素材与工程的登记方法见[附件说明](DOWNLOADS.md#releases)。

## 分享工程源码

将源码、依赖配置、编译脚本和必要的第三方许可放在 `runs/<模型标识>/source/`。用一份简短的 README 说明构建环境、运行命令和主程序的位置。保留模型生成的原始目录结构，注明影响复现的调整。

- 视频工程可以参考[鲲鹏](cases/video/kunpeng/runs/gpt-6.3-astra/source/)。清点渲染脚本实际读取的素材，按原路径准备[运行素材包](DOWNLOADS.md#releases)，用一份没有素材的副本验证恢复和渲染。
- 交互展品可以参考[领航员号](cases/interactive/navigator-station/runs/gpt-6.3-astra/source/)。在 `case.json` 对应的 `demos` 条目里填写 `run`，值与模型目录名相同，重新同步首页的源码入口。

## 本地预览与检查

使用 Python 3.10 或更新版本，在仓库根目录运行。

```sh
python3 scripts/build.py --check
python3 scripts/build.py
```

双击生成的 `index.html`。没有本地媒体时，仍可阅读提示词、在线播放已发布的预览，或从 GitHub Releases 下载原片。视频、附图和工程包的本地路径以及可选的 OSS 或 CDN 配置见[媒体说明](DOWNLOADS.md)。

有完整素材时，可以只打包一题。示例命令会把《洞天石扉》及其引用的本地文件打入 `dist/`，跳过其他作品。省略 `--case tianmu` 可打包全部案例。

```sh
python3 scripts/build.py --pack --case tianmu
```

轻量包包含该题的阅读页、提示词、展品和本地预览。选中案例的全部附件在本地齐备时，另生成带原片和工程的完整版。构建脚本不会上传任何文件。

## 提交前

运行 `git diff --cached --stat` 检查实际要提交的文件。保留 `assets/`、`downloads/`、`dist/`、`index.html` 的忽略规则。新增或替换本地素材时，同步更新对应的 SHA-256 记录。请勿强制提交二进制文件或在代码中写入 OSS 凭据。
