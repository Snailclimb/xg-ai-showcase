# 领航员号国际空间站 · GPT-6.3 Astra

下载[离线展品](../../../demos/gpt-6.3-astra.html)，用支持 WebGL 2 的桌面浏览器打开。按 `4` 拆开空间站，再按一次合拢。按空格点燃木星，再按一次可以暂停。点击左下角的阶段名称，回看那一段。

## 从哪里读起

[主程序](src/main.ts)负责把场景、镜头和交互串起来。[空间站](src/orbital.ts)里可以看到双环的结构，[天空](src/cosmos.ts)负责行星和背景。想知道点火时光效和声音如何同步，可以对照[点火时间表](src/score.ts)和[声音代码](src/sound.ts)。

## 本地构建

使用 Node.js 22.12 或更高版本和 npm，在当前 `source/` 目录执行以下命令。首次安装依赖需要联网。模型、纹理和声音由代码生成，无需另行下载素材包。

```sh
npm install
npm run build:wall
```

构建会先检查 TypeScript 类型，再生成 `dist-wall/index.html`。双击这个文件即可离线体验。重新构建只会更新构建目录，仓库里的原版展品会保留。

[原始提示词](../../../prompt.txt) · [第三方许可声明](THIRD_PARTY_NOTICES.txt)
