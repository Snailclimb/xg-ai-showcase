# 分享你的 AI 作品

一份作品写清三件事就够了。

1. **提示词**。贴出实际使用的原文。如果用到了参考图，可以用一句话说明画面。
2. **模型**。写明客户端、模型名称和关键设置。
3. **最终效果**。挑一个画面细节来写，比如“镜头拉远，鲸鱼还没有鲲的瞳孔大”。

Git 只收录文字、提示词和代码。图片、视频、声音及工程包请保留在本地。提交前核对[复用范围](REUSE.md)，去除本机路径、账号信息和密钥。

## 给已有题目添加作品

以 `tianmu` 为例，给作品取一个英文目录名，如 `my-model-01`。

- 在 `cases/video/tianmu/runs/my-model-01/` 下添加 `README.md` 和 `run.json`。沿用题目里的 `prompt.txt`，如果提示词不同，可以另建题目。
- 在题目页的表格里补上作品链接和成片规格。阅读页会自动列出可切换的模型。
- 如果成片已发布到抖音，可在 `run.json` 顶层添加 `douyin_url`，填入作品页地址或分享短链。记得在首页和作品页补上观看链接。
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

在 `cases/video/<题目标识>/` 添加 `case.json`、`prompt.txt` 和面向读者的 `README.md`。参照[开放题](cases/video/star-river/case.json)填写标题、原作、时长和画面设想。只提供完整提示词时删去 `short`。没有成片的题目会显示为待实测。新增题目后，给首页补一个入口。

## 本地预览与检查

使用 Python 3.10 或更新版本，在仓库根目录运行。

```sh
python3 scripts/build.py --check
python3 scripts/build.py
```

双击生成的 `index.html`。没有本地媒体时，仍可阅读提示词，通过作品链接观看成片。视频、附图和工程包的本地路径以及可选的 OSS 或 CDN 配置见[媒体说明](DOWNLOADS.md)。

有完整素材时，可以只打包一题。示例命令会把《洞天石扉》及其引用的本地文件打入 `dist/`，跳过其他作品。省略 `--case tianmu` 可打包全部案例。

```sh
python3 scripts/build.py --pack --case tianmu
```

轻量包包含该题的阅读页、提示词和本地预览。选中案例的工程文件在本地齐备时，另生成带工程的完整版。构建脚本不会上传任何文件。

## 提交前

运行 `git diff --cached --stat` 检查实际要提交的文件。保留 `assets/`、`downloads/`、`dist/`、`index.html` 的忽略规则。新增或替换本地素材时，同步更新对应的 SHA-256 记录。请勿强制提交二进制文件或在代码中写入 OSS 凭据。
