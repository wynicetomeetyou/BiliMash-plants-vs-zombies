# BiliMash · 植物大战僵尸风塔防

刷 B 站刷到一半，想来一局《植物大战僵尸》？在桌面 Chrome 装上这个插件，这回要守的就是首页的五张推荐视频。放下潮灯攒能量，摆好脉冲塔，别让潜航器溜过去。

**[下载 v1.0.1 安装 ZIP](https://github.com/wynicetomeetyou/BiliMash-plants-vs-zombies/releases/download/v1.0.1/BiliMash-plants-vs-zombies-v1.0.1.zip)** · [观看 B 站展示视频](https://www.bilibili.com/video/BV1WDxk6bEVD/)

## 安装

1. 下载上面的 ZIP 并全部解压。
2. 在桌面 Chrome 打开 `chrome://extensions`，开启「开发者模式」。
3. 点「加载已解压的扩展程序」，选含有 `manifest.json` 的文件夹。
4. 刷新 B 站页面，就可以照着下面的玩法试一局了。 [完整安装说明](安装与操作.md)

## 怎么玩

点「进入植物大战僵尸风塔防」，确认五条防线，就可以开守了。点能量珠把能量收起来，用潮灯继续攒能量，或者摆脉冲塔打潜航器。想拖住潜航器，可以放块晶盾。敌人扎堆了，就用潮汐雷炸一片。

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
