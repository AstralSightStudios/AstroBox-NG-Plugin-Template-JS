# AstroBox 插件模板（JavaScript）

## API v5

| 示例 | 运行方式 | 产物 |
| --- | --- | --- |
| [`examples/v5`](examples/v5) | AstroBox 内置 QuickJS-ng，包内包含 ES 模块和网页 | `dist/javascript.abp` |
| [`examples/v5-component`](examples/v5-component) | ComponentizeJS 0.25.0 生成自带 SpiderMonkey 的 Wasm 组件 | `dist/javascript-component.abp` |

两种方式都需要 Node.js 20.19+（20.x）或 22.12+。进入任一示例目录，执行以下命令安装本地 AstroBox v5 SDK 并打包。

```sh
npm install --no-save --package-lock=false --install-links /absolute/path/to/pluginsystem/sdk/v5
npm run package
```

自带运行时的示例需要 `wit/` 中的 v5 定义。在模板仓根目录执行以下命令初始化或更新子模块。

```sh
git submodule update --init --recursive
git submodule update --remote --checkout wit
```

开发中的 v5 WIT 可通过 `ASTROBOX_WIT_DIR` 指向本地目录。组件示例从实际 WIT 提取 Web 接口，通过同步导出完成 Echo 请求。这个入口适合可以立即完成的处理函数。示例关闭了组件运行时的 HTTP 和 fetch-event 内置导入。

导入 `.abp` 后点击 **Send echo**，检查网页同时收到响应和 `echo.received` 事件。内置运行时示例可额外执行 `npm test`。

### 多页面示例

[节奏](examples/rhythm) 使用内置 QuickJS-ng，展示专注计时、设置表单、会话记录、可配置的图标底栏和页面转场。进入该目录执行同样的安装、打包命令，产物为 `dist/rhythm.abp`。

## API v4 旧示例

仓库根目录的 `src/plugin.js` 和 `scripts/build.mjs` 对应 API Level 4。

### 补丁版 ComponentizeJS

上游 ComponentizeJS 尚未实现 `async func`，而 Level 4 的接口全是 `async func`，
直接用官方版本会报：

```
thread '<unnamed>' panicked at crates/spidermonkey-embedding-splicer/src/bindgen.rs:719:
not yet implemented
```

本模板的 `package.json` 因此指向我们维护的分支
[`AstralSightStudios/ComponentizeJS@astrobox/async-func-support`](https://github.com/AstralSightStudios/ComponentizeJS/tree/astrobox/async-func-support)，
它把 async 函数按**同步 lower / 同步 lift** 处理（这在组件模型里是合法的）。
等上游合入后即可切回官方包。

> 用 git 依赖时 npm 会现场构建 splicer，需要本机有 Rust 与 `wasm32-wasip1` target：
> `rustup target add wasm32-wasip1`

## 使用

```bash
git submodule update --init --recursive   # 拉 wit/
npm install
npm run build          # 构建到 dist/
npm run package        # 顺便打 .abp
```

## 写插件时要知道的

- **WIT 的 enum 在 JS 里是字符串**：`new Element('div', ...)`，不是 `ElementType.DIV`。
- **宿主接口虽然声明为 `async func`，在 JS 侧是同步调用**：被同步 lower 了，
  调用期间 JS 线程阻塞到宿主返回，不要 `await`（await 一个非 Promise 也无害）。
- 导出的函数可以是 `async`，引擎会在返回前把 Promise 结算掉。
- 产物约 14 MB（内嵌 SpiderMonkey）。
