# XG AI Showcase · AI 实测作品集

这里分享 AI 作品、使用的模型和提示词。喜欢哪个画面，可以直接复制分镜，换个模型试试。

## 当古诗文有了画面

这两部 15 秒短片都使用了 Codex 中的 GPT-6.3 Astra（Ultra）。点击作品名查看画面介绍和成片规格。

| 作品 | 观看成片 | 提示词 |
| --- | --- | --- |
| [洞天石扉，訇然中开](cases/video/tianmu/README.md) | [在抖音观看 ↗](https://www.douyin.com/video/7718273716618038538) | [分镜](cases/video/tianmu/prompt.txt) · [7 条生图提示词](cases/video/tianmu/runs/gpt-6.3-astra/image-prompts.json) |
| [北冥有鱼，鲲化为鹏](cases/video/kunpeng/README.md) | [在抖音观看 ↗](https://www.douyin.com/video/7718240599542943011) | [分镜](cases/video/kunpeng/prompt.txt) · [10 条生图提示词](cases/video/kunpeng/runs/gpt-6.3-astra/image-prompts.txt) |

**待实测**　[满船清梦压星河](cases/video/star-river/README.md) · [简短提示词](cases/video/star-river/short.txt) · [12 秒分镜](cases/video/star-river/prompt.txt)

## 本地阅读

用 Python 3.10 或更新版本在仓库根目录运行以下命令，双击生成的 `index.html`，就能切换作品、查看和复制提示词。

```sh
python3 scripts/build.py
```

[22 个选题](IDEAS.md) · [提交作品](CONTRIBUTING.md) · [媒体配置](DOWNLOADS.md) · [复用说明](REUSE.md)
