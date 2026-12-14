[返回作品页](../../README.md)

# 满船清梦压星河 · GPT-6.3 Astra

Codex · 2026 年 12 月 12 日 · 12 秒 · 3840 × 2160 · 24 帧/秒

**[↓ 下载 4K 原片 · 78 MiB][star-river-video]** · [中文分镜](../../prompt.txt) · [3 条生图提示词](image-prompts.json) · [工程源码](source/)

## 镜头转了半圈，船头为什么还朝右？

看第 4 秒到第 10 秒。镜头顺着涟漪俯下去，开始旋转。木舟和倒影先后离开画面，星河一直留在镜头里。

[镜头代码](source/src/lake.metal)里的 `camera()` 在第 7.14 秒后把转角减去半圈。这个时候画面里看不到船，观众跟着星星转，等船回来时，船头还是朝右的。

## 三张原图和一声水响

木舟、白衣诗人和酒壶来自同一张图。另外两张图分别画了湖岸和银河。指尖落下时，程序算出水面的起伏，船舷、白衣和星星的倒影一起晃动。

本地优化版保留了虫鸣、风声和水声。第 3.65 秒的触水声和第一圈波纹同时出现。可以在[声音源码](source/sound/lake.cpp)里找到这段声音的合成方式。

[运行素材与制作环境](../../../../../DOWNLOADS.md#star-river)

[star-river-video]: https://github.com/Snailclimb/xg-ai-showcase/releases/download/films/star-river-gpt-6.3-astra.mp4
