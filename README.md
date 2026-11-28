# BiliMash · 植物大战僵尸风塔防

在 B 站首页布置珊瑚装置，抵御潜航器，守住推荐视频。

[在 B 站观看 BiliMash 展示视频](https://www.bilibili.com/video/BV1WDxk6bEVD/)

## 下载与安装

在本仓库右侧 **Releases** 打开 `v1.0.1`，从 **Assets** 下载 `BiliMash-reef-defense-v1.0.1.zip`。安装 ZIP 含有扩展及运行素材，解压后即可加载。GitHub 自动生成的 `Source code (zip)` 供开发使用。

桌面 Chrome 120 或更新版本的具体操作见 [安装与操作](安装与操作.md)。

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
