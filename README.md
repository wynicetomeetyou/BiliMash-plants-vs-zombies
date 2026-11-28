# BiliMash · 植物大战僵尸风塔防

刷 B 站刷到一半，突然想种排豌豆？这回要守的是首页的推荐视频。先捡阳光，再挑种子，别让僵尸跑过去。玩法参考《植物大战僵尸》。

**[下载原样安装 ZIP（v0.19.1）](https://github.com/wynicetomeetyou/BiliMash-plants-vs-zombies/releases/download/v0.19.1-original/BiliMash-plants-vs-zombies-v0.19.1.zip)** · [观看 B 站展示视频](https://www.bilibili.com/video/BV1WDxk6bEVD/)

## 安装

1. 下载上面的 ZIP 并全部解压。
2. 在桌面 Chrome 地址栏打开 `chrome://extensions`，开启「开发者模式」。
3. 点「加载已解压的扩展程序」，选直接含有 `manifest.json` 的文件夹。
4. 打开或刷新 B 站。

## 怎么玩

打开 B 站首页，点右下角的「进入游戏」，确认这局要守住哪些视频。先点落下的阳光，再从底栏选种子，把植物种到场上。想换位置就用铲子。工具栏还能回收推荐和退出游戏。

## 从源码构建

下面的步骤用于构建本仓库的 v1.0.1 源码。如果你想玩原样版，直接用上面的安装 ZIP。

使用 Node.js 24 或更新版本，在仓库目录运行以下命令。运行素材在 `extension/`，构建输出为可加载的 `dist/extension`。

```powershell
npm ci
npm run check
npm run build
```

珊瑚装置、潜航器、海底插画及音乐的生成脚本在 `tools/`，需要 Python 和 Pillow。

## 许可证

项目原创代码、美术、模型和合成音频采用 MIT，署名 `BiliMash contributors`。第三方代码、工具图标与依赖按其原许可提供。本项目为面向 B 站网页的非官方扩展。 [项目许可证](LICENSE) · [第三方声明](THIRD_PARTY_NOTICES.md)
