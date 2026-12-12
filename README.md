# XG AI Showcase

**AI 实测作品集** · 在抖音看成片，展开分镜看提示词

[古诗文短片](#films) · [互动 3D](#interactive) · [待实测](#try) · [本地阅读](#reader)

<a id="films"></a>

## 当古诗文有了画面

**GPT-6.3 Astra（Ultra）** · Codex · 每部 15 秒

### 洞天石扉，訇然中开

镜头越过白衣诗人的肩头。石门一开，便是李白笔下的“日月照耀金银台”。

**[▶ 在抖音观看][tianmu-video]** · [分镜](cases/video/tianmu/prompt.txt) · [7 条生图提示词](cases/video/tianmu/runs/gpt-6.3-astra/image-prompts.json) · [详情](cases/video/tianmu/README.md)

<details>
<summary>展开分镜 · 第 8–15 秒，穿过石门</summary>

> 镜头从诗人的肩膀上方缓慢向前飞行，穿过巨大的石门。<br>
> 眼前忽然出现一个浩瀚无底的仙界。<br>
> 无数中国古典金银楼阁悬浮于云海之上，<br>
> 巨大瀑布从悬空山峰坠入无尽深渊，<br>
> 太阳与明月同时悬挂在天空，<br>
> 数只巨大的白色仙鹤从镜头前优雅飞过。<br>
> 远方还有层层叠叠的天宫延伸至天际。

</details>

### 北冥有鱼，鲲化为鹏

怎么用 4 秒拍出鲲有多大？镜头拉远，游过它眼前的鲸鱼还没有它的瞳孔大。

**[▶ 在抖音观看][kunpeng-video]** · [分镜](cases/video/kunpeng/prompt.txt) · [10 条生图提示词](cases/video/kunpeng/runs/gpt-6.3-astra/image-prompts.txt) · [详情](cases/video/kunpeng/README.md)

<details>
<summary>展开分镜 · 开头 4 秒，鲸群与鲲眼</summary>

> 北冥深海，幽暗的蓝色海水中，一群渺小的鲸鱼缓缓游过。<br>
> 镜头逐渐拉远，才发现它们正在一只巨大生物的眼睛前游动。<br>
> 巨鲲缓缓睁开金色眼睛，庞大的身躯如同海底山脉，<br>
> 仅仅轻微摆尾便引发巨大的海底暗流。

</details>

<a id="interactive"></a>

## 互动 3D · 领航员号

用 Three.js 把《流浪地球》里的领航员号国际空间站做成离线展品。提示词设定了三种场景，也写明了交互方式。按 `4` 拆解空间站，按空格键点燃木星。

**[完整提示词](cases/interactive/navigator-station/prompt.txt)** · [展品设想](cases/interactive/navigator-station/README.md) · 仅收录提示词

<a id="try"></a>

## 待实测 · 满船清梦压星河

> 醉后不知天在水，满船清梦压星河。——《题龙阳县青草湖》

- [简短提示词](cases/video/star-river/short.txt)只给诗句、时长和风格，镜头由模型设计。
- [12 秒分镜](cases/video/star-river/prompt.txt)从诗人的指尖触水写到镜头旋转 180 度，湖中的倒影化作银河。

[查看这道题](cases/video/star-river/README.md) · [浏览 22 个古诗文选题](IDEAS.md)

<a id="reader"></a>

## 本地阅读

想在同一页切换作品、复制或下载提示词，可以在仓库根目录用 Python 3.10 或更高版本运行以下命令。

```sh
python3 scripts/build.py
```

双击生成的 `index.html` 即可离线阅读，无需安装第三方包。观看抖音视频需要联网。

[分享你的作品](CONTRIBUTING.md) · [媒体配置](DOWNLOADS.md) · [复用说明](REUSE.md)

[tianmu-video]: https://www.douyin.com/video/7718273716618038538
[kunpeng-video]: https://www.douyin.com/video/7718240599542943011
