<h1 align="center">XG AI Showcase</h1>

<p align="center"><strong>AI 实测作品集</strong> · 看成片，玩 3D，复制原始提示词</p>

<p align="center">
  <a href="#films">看短片</a> · <a href="#interactive">互动 3D</a> · <a href="#try">换你来拍</a> · <a href="#reader">离线体验</a> · <a href="DOWNLOADS.md">成片与工程</a>
</p>
<a id="films"></a>

## 庄子的鲲，李白的仙界

两部短片各 15 秒，都用 Codex 里的 **GPT-6.3 Astra（Ultra）** 制作。点击插画海报，在抖音看成片。

[![《北冥有鱼，鲲化为鹏》插画海报，七头鲸鱼游过一只金色巨眼。点击观看成片。](docs/posters/kunpeng.svg)][kunpeng-video]

**[▶ 看成片][kunpeng-video]** · [分镜](cases/video/kunpeng/prompt.txt) · [10 条生图提示词](cases/video/kunpeng/runs/gpt-6.3-astra/image-prompts.txt) · [详情](cases/video/kunpeng/README.md)

<!-- showcase:kunpeng -->
<!-- /showcase -->

**怎么用 4 秒拍出鲲有多大？** 我让鲸鱼先出场。等镜头拉远，才看清一整头鲸鱼还没有鲲的瞳孔大。

<details>
<summary>看开头 4 秒的分镜原文</summary>

> 北冥深海，幽暗的蓝色海水中，一群渺小的鲸鱼缓缓游过。<br>
> 镜头逐渐拉远，才发现它们正在一只巨大生物的眼睛前游动。<br>
> 巨鲲缓缓睁开金色眼睛，庞大的身躯如同海底山脉，<br>
> 仅仅轻微摆尾便引发巨大的海底暗流。

</details>

---

[![《洞天石扉，訇然中开》插画海报，仙鹤飞过日月同天的云海。点击观看成片。](docs/posters/tianmu.svg)][tianmu-video]

**[▶ 看成片][tianmu-video]** · [分镜](cases/video/tianmu/prompt.txt) · [7 条生图提示词](cases/video/tianmu/runs/gpt-6.3-astra/image-prompts.json) · [详情](cases/video/tianmu/README.md)

<!-- showcase:tianmu -->
<!-- /showcase -->

**石门打开时，观众站在哪儿？** 在白衣诗人身后。镜头越过他的肩头，观众才和他一起看见李白笔下的“日月照耀金银台”。

<details>
<summary>看最后 7 秒的分镜原文</summary>

> 镜头从诗人的肩膀上方缓慢向前飞行，穿过巨大的石门。<br>
> 眼前忽然出现一个浩瀚无底的仙界。<br>
> 无数中国古典金银楼阁悬浮于云海之上，<br>
> 巨大瀑布从悬空山峰坠入无尽深渊，<br>
> 太阳与明月同时悬挂在天空，<br>
> 数只巨大的白色仙鹤从镜头前优雅飞过。<br>
> 远方还有层层叠叠的天宫延伸至天际。

</details>

<a id="interactive"></a>

## 按下空格，点燃木星

[![领航员号国际空间站插画海报。点击观看 GPT-6.2 Astra 与 GPT-6.3 Astra 的上下对比。](docs/posters/navigator-station.svg)][station-video]

**[▶ 看对比 · 47 秒][station-video]** · [完整提示词](cases/interactive/navigator-station/prompt.txt) · [详情](cases/interactive/navigator-station/README.md)

**同一座空间站，两代模型做出来差多少？** 视频上方是 GPT-6.2 Astra，下方是 GPT-6.3 Astra。可以从第 25 秒看起，先看两座空间站怎么拆开，再看点燃木星时的镜头。

**亲手拆一次领航员号。** 两版展品都能单独运行。点开下表的 HTML，在 GitHub 文件页选择 **Download raw file**，保存后用桌面浏览器打开。无需安装依赖，也能断网玩。

<!-- showcase:navigator-station -->

| 模型 | 离线单文件 |
| --- | --- |
| GPT-6.2 Astra | [HTML · 594 KiB](cases/interactive/navigator-station/demos/gpt-6.2-astra.html) |
| GPT-6.3 Astra | [HTML · 611 KiB](cases/interactive/navigator-station/demos/gpt-6.3-astra.html) |

<!-- /showcase -->

<details>
<summary>试试这三个按键</summary>

<kbd>2</kbd>　飞过舷窗，贴近 MOSS 的红眼。<br>
<kbd>4</kbd>　拆解空间站，显示八处标注。<br>
<kbd>空格</kbd>　喷口亮起，光束射向木星。

</details>

<a id="try"></a>

## 换你来拍 · 满船清梦压星河

只用两行提示词，试试让模型自己安排镜头。

```text
将中国古诗“醉后不知天在水，满船清梦压星河”
拍摄成一段12秒的东方浪漫主义电影。
```

同一句诗还有一份[12 秒分镜](cases/video/star-river/prompt.txt)。诗人的指尖碰到湖面，涟漪荡开。镜头缓缓转过 180 度，小舟还是原来的朝向，船底已经划过了银河。

[简短版](cases/video/star-river/short.txt) · [题目详情](cases/video/star-river/README.md) · [22 个选题](IDEAS.md) · **[投稿](CONTRIBUTING.md)**

<a id="reader"></a>

## 把作品带回本地

只想体验空间站，下载上面任一版 HTML 就够了。想一边看作品、一边复制提示词，可以在仓库根目录用 Python 3.10 或更高版本生成阅读页。

```sh
python3 scripts/build.py
```

双击生成的 `index.html`。选“领航员号”可以直接打开两个版本，选短片可以逐段看分镜、复制生图提示词。观看抖音视频需要联网。

克隆仓库就能拿到提示词、代码、插画海报和两份 3D 展品。原片、制作工程和图层包会单独放在 GitHub Releases，发布后可以在作品下方按需下载。

[分享你的作品](CONTRIBUTING.md) · [下载与运行说明](DOWNLOADS.md) · [复用说明](REUSE.md)

[kunpeng-video]: https://www.douyin.com/video/7718240599542943011
[tianmu-video]: https://www.douyin.com/video/7718273716618038538
[station-video]: https://www.douyin.com/video/7718309470262037795
