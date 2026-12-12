# AstroBox JavaScript 插件模板

## 目录与运行方式

- `examples/v5` 使用 AstroBox 内置的 QuickJS-ng。`backend/` 是插件脚本，`web/` 是沙箱网页。后端运行环境是 QuickJS，Node.js 用于开发和打包。
- `examples/v5-component` 用固定版本的 ComponentizeJS 构建自带 SpiderMonkey 的组件。构建脚本从实际 WIT 提取 Web 接口，当前 Echo 回调使用同步 lift。
- `examples/rhythm` 是内置运行时的专注计时示例，包含自定义底栏、页面转场和通过 IPC 更新的设置与会话记录。
- `wit/` 是独立的 Git submodule。初始化用 `git submodule update --init --recursive`。需要更新时用 `git submodule update --remote --checkout wit`，记录更新后的 Git 指针。开发未发布接口可设置 `ASTROBOX_WIT_DIR`。
- 仓库根目录的 `src/` 与 `scripts/build.mjs` 对应旧版 API v4 模板。修改示例时核对各目录的 `manifest.json`。

## 验证

- 进入要修改的示例目录，按 README 安装本地 v5 SDK，执行 `npm run package`。内置运行时示例也可执行 `npm test`。
- 将 `.abp` 导入 AstroBox。Echo 示例点击 **Send echo**，检查网页收到请求返回值和 `echo.received` 事件。节奏示例检查计时、设置保存、底栏和页面转场。使用同一个 Web 客户端驱动页面导航和 IPC。
- 后端额外模块应按清单打包，网页通过 SDK 打成单文件 HTML。构建产物和 `node_modules` 按 `.gitignore` 管理。
