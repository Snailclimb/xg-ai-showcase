# XG AI Showcase · AI 实测作品集

同一道题，AI 第一版能做到哪一步？再追问一句，它又改了什么？

这里记录实际发给模型的提示词、每轮追加的要求、成品里能看到的变化，以及模型用了哪些工具。欢迎拿同一份提示词换个模型试试。

[22 个选题](IDEAS.md) · [提交你的实测](CONTRIBUTING.md) · [制作环境与媒体配置](DOWNLOADS.md) · [复用说明](REUSE.md)

## 当古诗文有了画面

把一段中文分镜交给 Codex 里的 GPT-6.3 Astra（Ultra），它调用 ImageGen 生成素材，写程序渲染画面、合成声音。下面两部短片都做了两轮。**目前公开文字记录、提示词和阅读页源码。视频、原图、追问截图和制作工程暂时保留在本地。**

| 题目 | 拿走提示词 | 看实测过程 |
| --- | --- | --- |
| [洞天石扉，訇然中开](cases/video/tianmu/README.md) | [15 秒分镜](cases/video/tianmu/prompt.txt) · [7 条生图词](cases/video/tianmu/runs/gpt-6.3-astra/image-prompts.json) | [一张截图改了最后 5 秒](cases/video/tianmu/runs/gpt-6.3-astra/README.md) |
| [北冥有鱼，鲲化为鹏](cases/video/kunpeng/README.md) | [15 秒分镜](cases/video/kunpeng/prompt.txt) · [10 条生图词](cases/video/kunpeng/runs/gpt-6.3-astra/image-prompts.txt) | [只画了一头鲸鱼，怎么游出了七头？](cases/video/kunpeng/runs/gpt-6.3-astra/README.md) |
| [满船清梦压星河](cases/video/star-river/README.md) | [简短版](cases/video/star-river/short.txt) · [12 秒分镜](cases/video/star-river/prompt.txt) | 待实测，欢迎来试 |

### 只说一句“继续优化这个场景”，模型怎么知道要改哪里？

李白写“洞天石扉，訇然中开”。第一版里，镜头穿过石门，几只仙鹤横着飞过云海。

第二轮的文字只有上面这一句，还附了一张原片第 11 秒的截图。新一版里，离镜头最近的那只仙鹤从左下角飞进来，拍了两下翅膀，转身飞向远处的天宫。两版沿用了同样的 7 张场景和人物原图，工程里多了 96 帧用 Blender 渲染的仙鹤动画。

### 分镜里要有鲸群，生图提示词里却写着“no other whales”

《鲲化为鹏》开头，几头鲸鱼游过一只金色的眼睛，观众这才看出鲲的体型有多大。

翻开工程里的提示词，第一条只画鲲眼，第二条单独画一头鲸鱼。渲染程序给七头鲸鱼分别安排位置、大小和摆尾时机。第二轮又调小了瞳孔右边那头鲸鱼，相同的眼睛看起来就更大了。

## 在本地读提示词

直接点表格里的链接即可阅读。想在同一页切换案例、复制分镜和追问，用 Python 3.10 或更新版本在仓库根目录运行以下命令，无需安装第三方包。

```sh
python3 scripts/build.py
```

双击生成的 `index.html` 即可使用。没有媒体文件时，阅读页只展示文字。已有本地素材时，可以切换初版、第二版和同步对比视频。
