# 节奏

「节奏」是使用 AstroBox 内置 QuickJS-ng 的 API v5 专注计时示例。它演示了自定义图标、无底色的标签栏、带动效的子页导航，以及通过网页 IPC 保存时长和更新会话记录。

在本目录执行以下命令。使用支持 `tabBarAppearance` 和 `animatePages` 的本地 v5 SDK。

```sh
npm install --no-save --package-lock=false --install-links /absolute/path/to/pluginsystem/sdk/v5
npm run package
```

导入 `dist/rhythm.abp`，打开「节奏」。切换专注、短休和长休，开始计时，再打开「计时设置」修改时长或开启自动短休。会话记录由插件运行时在内存中保存，运行时重启后重置。
