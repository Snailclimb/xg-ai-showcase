[返回作品集](../../../README.md)

# 《流浪地球》领航员号国际空间站

https://github.com/user-attachments/assets/e9df02a9-c92c-4031-bd3c-e7016c03b95c

**[↓ 下载对比视频 · 103 MiB][navigator-station-video]** · [完整提示词（TXT）](prompt.txt)

视频上方是 **GPT-6.2 Astra**，下方是 **GPT-6.3 Astra**。两版都把领航员号做成了能离线打开的 Three.js 互动展品。

## 选一个版本，自己操作

<!-- showcase:navigator-station -->

| 模型 | 离线单文件 | 工程源码 |
| --- | --- | --- |
| GPT-6.2 Astra | [HTML · 594 KiB](demos/gpt-6.2-astra.html) | [查看源码](runs/gpt-6.2-astra/source/) |
| GPT-6.3 Astra | [HTML · 611 KiB](demos/gpt-6.3-astra.html) | [查看源码](runs/gpt-6.3-astra/source/) |

<!-- /showcase -->

在 GitHub 打开 HTML 文件页，点右上方的 **Download raw file**。保存为 `.html` 后双击，用支持 WebGL 2 的桌面浏览器打开。两版可以分别开在两个标签页里。先按 `3` 看同一片极光下的双环，再按 `4` 比较拆解时的部件位置。

## 看哪几个镜头

- **开场**　从木星云带切换到低轨极光和太阳氦闪，留意重力环和舷窗的光线变化。
- **约第 25 秒**　空间站拆开。对照两道重力环、太阳能帆板和主桁架的位置。
- **约第 31 秒**　点火。看镜头怎么从 MOSS 红眼转到喷口，再跟着光束飞向木星。

## 互动设计

两版展品使用 Three.js 和 TypeScript，工程打包与运行方法见[制作环境](../../../DOWNLOADS.md#navigator-station)。

| 按键 | 功能 |
| --- | --- |
| `1` / `2` | 全景环绕 / 特写 |
| `3` / `4` | 切换场景 / 拆解空间站 |
| 空格 | 点燃木星 |
| `M` / `H` | 开关声音 / 显示或隐藏界面 |

[navigator-station-video]: https://github.com/Snailclimb/xg-ai-showcase/releases/download/films/navigator-comparison.mp4
