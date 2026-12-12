# 用同一道题试试别的模型

先保留第一版。后来靠一句追问改好的地方，往往最值得对比。

## 提交实测

一次实测可以用下面四项讲清楚。Git 只提交文字和代码，图片、视频、声音及工程包保留在本地。

1. 实际发送的提示词，以及参考图和起始文件的文字说明。
2. 实测日期、客户端、模型、推理设置和可用工具。未知项写“未知”。
3. 初版结果。多次试验后挑选的作品请说明尝试次数，标注哪一次是展示版。
4. 读者能核对的一处细节，例如“第 12 秒看离镜头最近的鹤”。如果有后续追问，记录追问原话、附图说明和对应结果，另写明人工修改。

分享前核对[复用范围](REUSE.md)，去除本机路径、账号信息和密钥。

## 给已有题目增加一次实测

以 `tianmu` 为例。给新记录取个英文目录名，如 `my-model-01`。

- 在 `cases/video/tianmu/runs/my-model-01/` 下放入 `README.md` 实测记录和 `run.json`。
- 在 `assets/tianmu/my-model-01/` 下放入对应的 `cover.png` 和 `v1.mp4`。这个目录由 Git 忽略，不需要提供媒体也能提交文字。保留题目原有的 `prompt.txt`。若改了首轮输入，单独建题并交代差异。
- 将新记录链接加入该题 README 的同题实测表。离线页会自动发现新记录并显示选择菜单。

单轮记录的 `run.json` 可以从这个例子开始。请按实测填写日期和具体内容。

```json
{
  "client": "客户端",
  "model": "模型名称",
  "date": "YYYY-MM-DD",
  "effort": "未知",
  "cover": "cover.png",
  "versions": [{"name": "初版", "file": "v1.mp4"}],
  "description": "说明一个能在成片里核对的细节。"
}
```

每次追问在 `versions` 末尾添加一项，用 `followup` 指向实测目录里的文本，用 `reference` 指向素材目录里的附图。最后一项作为默认展示版本，封面取自该版。可以参考[附图追问实例](cases/video/tianmu/runs/gpt-6.3-astra/run.json)。

## 新增一道视频题

在 `cases/video/<题目标识>/` 添加 `case.json`、`prompt.txt` 和面向读者的 `README.md`。参照[开放题](cases/video/star-river/case.json)填写标题、原作、时长和观察重点。只提供完整提示词时删去 `short`。没有实测记录会显示为待实测。新增题目后，给首页补一个入口。

## 本地预览与检查

使用 Python 3.10 或更新版本，在仓库根目录运行。

```sh
python3 scripts/build.py --check
python3 scripts/build.py
```

双击生成的 `index.html`。即使本地没有媒体，也可以阅读分镜、追问和制作说明。视频、附图和工程包的本地路径以及可选的 OSS 或 CDN 配置见[媒体说明](DOWNLOADS.md)。

有完整素材时，可以只打包一题。示例命令会把《洞天石扉》及其引用的本地文件打入 `dist/`，跳过其他作品。省略 `--case tianmu` 可打包全部案例。

```sh
python3 scripts/build.py --pack --case tianmu
```

轻量包包含该题的阅读页、提示词和本地预览。四份工程不随 Git 分发。选中案例的工程文件在本地齐备时，另生成带工程的完整版。构建脚本不会上传任何文件。

## 提交前

运行 `git diff --cached --stat` 检查实际要提交的文件。保留 `assets/`、`downloads/`、`dist/`、`index.html` 的忽略规则。新增或替换本地素材时，同步更新对应的 SHA-256 记录。请勿强制提交二进制文件或在代码中写入 OSS 凭据。
