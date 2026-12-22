# 中文整合版的构建文件

`npm run package:zh-cn` 依次运行下面几步，只能在 Windows 上使用：

| 步骤 | 作用 |
| --- | --- |
| `runtimes.mjs` | 下载并校验固定版本的 Node.js、Python、NumPy 和 SciPy |
| `icon.py` | 画启动器图标 |
| `docs.py` | 把 `docs/zh-CN` 的教程转成网页 |
| `npm run build:web` | 构建中文编辑器 |
| `build.mjs` | 编译启动器，收集文件，核对界面图片，生成压缩包 |

其他文件：

| 文件 | 内容 |
| --- | --- |
| `../src/i18n/zh-CN.json` | 界面译文 |
| `../src/i18n/index.js` | 在显示时替换文字，不改动项目数据，并跟随官方的语言设置 |
| `zh/strings.json` | 服务端和 MCP 提示的译文，构建时替换 |
| `zh/mcp`、`zh/skills`、`zh/public` | AI 助手说明和许可页面的中文版 |
| `Launcher.cs` | Windows 启动窗口 |
| `launch.mjs` | 启动编辑器和 Companion；第一次运行时请用户同意 Epic 条款，再从 humanoit.dev 下载角色文件；资源库文件在编辑器第一次用到时下载 |
| `character-entry.mjs` | 构建时打包成 `character.mjs`，提供角色下载、校验和本地读取 |
| `character.json` | 固定的官方角色文件清单。官方更新导致下载失败时，启动器会改用最新清单 |

中文整合版的版本号是 `package.json` 里的 `zhEdition`，大于 1 时压缩包名会加上 `-r` 和这个数字。角色和资源库文件不放进压缩包。压缩包里的图片必须都来自 `public`，多出或缺少时构建会停下。

改进翻译时，编辑 `zh-CN.json` 或 `zh/strings.json` 后重新构建即可。原版更新后，如果某条服务端原文已经不存在，构建会停下并列出它。
