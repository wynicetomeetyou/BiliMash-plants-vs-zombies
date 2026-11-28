# BiliMash · 植物大战僵尸风塔防

参考《植物大战僵尸》的玩法，做成了 B 站桌面网页上的 Chrome 扩展。放下潮灯和脉冲塔，收集能量珠，守住五张推荐视频。

**[下载 v1.0.1 安装 ZIP](https://github.com/wynicetomeetyou/BiliMash-plants-vs-zombies/releases/download/v1.0.1/BiliMash-plants-vs-zombies-v1.0.1.zip)** · [观看 B 站展示视频](https://www.bilibili.com/video/BV1WDxk6bEVD/)

## 安装

1. 下载上面的 ZIP 并全部解压。
2. 在桌面 Chrome 打开 `chrome://extensions`，开启「开发者模式」。
3. 点「加载已解压的扩展程序」，选含有 `manifest.json` 的文件夹。
4. 刷新 B 站页面，再按下面的玩法说明开始。 [完整安装说明](安装与操作.md)

## 怎么玩

点「进入植物大战僵尸风塔防」，确认五条防线并开始守护。收集能量珠，选择潮灯生产能量或部署脉冲塔攻击。晶盾用于拖住潜航器，潮汐雷用于范围清场。

## 从源码构建

使用 Node.js 24 或更新版本，在仓库目录运行以下命令。运行素材在 `extension/`，构建输出为可加载的 `dist/extension`。

```powershell
npm ci
npm run check
npm run build
```

珊瑚装置、潜航器、海底插画及音乐的生成脚本在 `tools/`，需要 Python 和 Pillow。

## 许可证

项目原创代码、美术、模型和合成音频采用 MIT，署名 `BiliMash contributors`。第三方代码、工具图标与依赖按其原许可提供。本项目为面向 B 站网页的非官方扩展。 [项目许可证](LICENSE) · [第三方声明](THIRD_PARTY_NOTICES.md)
