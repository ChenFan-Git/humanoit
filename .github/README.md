<h1 align="center">Humanoit 中文整合版</h1>

<p align="center">在浏览器里捏 3D 角色：脸型、发型、穿搭、姿势、表情。<br>解压，双击，就能启动。</p>

> **这是非官方的简体中文整合版。** 官方编辑器在 **[humanoit.dev](https://humanoit.dev/)**，打开网页就能用，功能也最新。原项目是 [azakhary/humanoit](https://github.com/azakhary/humanoit)，作者 Avetis Zakharyan。原作者同意这个版本使用 Humanoit 的名称、标志和界面图片，但没有参与制作。中文版的问题请在本仓库反馈，不要去打扰原作者。英文原版说明见 [README.md](../README.md)。

<p align="center"><img src="../docs/zh-CN/images/overview.webp" width="70%" alt="中文版编辑器：左侧是服装面板，右侧是穿毛衣和格子裙的 3D 角色"></p>

## 和原版有什么不同

| | 官方版 | 中文整合版 |
| --- | --- | --- |
| 使用方式 | 打开 [humanoit.dev](https://humanoit.dev/)，或用命令行在本机运行 | Windows 上解压后双击 EXE，在本机运行 |
| 版本 | 持续更新 | 基于官方 1.2.0 |
| 中文 | 可在设置中切换，覆盖常用面板 | 默认中文，8700 多条译文，包括专业工具、报错和 AI 助手说明，也能切回英文 |
| 中文教程 | 快速入门一页 | 11 篇，随包附带 |
| 运行环境 | 网页版不需要，本机运行要准备 Node.js | Node.js 和 Python 已经打包在内 |

想用最新功能，请选官方版。想在自己电脑上运行、看中文教程，可以用这个版本。

<p align="center"><img src="../docs/zh-CN/images/compare.webp" width="80%" alt="同一个面部面板的英文和中文界面"></p>

## 下载和启动

1. 打开本仓库首页右侧的 **Releases**，下载 `Humanoit-zh-CN-v1.2.0-Windows-x64.zip`。
2. **完整解压**到较短的路径，例如 `D:\Humanoit`。
3. 双击 **启动 Humanoit 中文版.exe**。
4. 第一次启动时，启动器会显示 Epic Games 的条款。阅读后点 **同意并下载**，从 humanoit.dev 下载约 84 MB 的角色文件。下载完会自动用 Chrome 或 Edge 打开编辑器，以后启动只要几秒。

<p align="center"><img src="../docs/zh-CN/images/launcher.webp" width="436" alt="启动器窗口，显示“正在运行”"></p>

需要 64 位 Windows 10 或 11，以及桌面版 Chrome 或 Edge。启动器没有购买代码签名证书，Windows 可能会弹出提醒，请先确认文件来自本仓库。

角色文件包含 Epic Games 的 MetaHuman 数据，按条款不能转发，所以不在压缩包里。经原作者同意，启动器会在你同意条款后，把它们从 humanoit.dev 下载到你的电脑。面部识别、小腿解剖等功能第一次使用时，也会自动下载所需的文件。完整说明见 [使用说明](../docs/zh-CN/使用说明.md)。

## 能做什么

<table>
<tr>
<td width="50%"><img src="../docs/zh-CN/images/clothing.webp" alt="服装资源库和换装后的角色"><br><b>换穿搭</b>：成套服装一键换上，也能单独改颜色、材质和版型。</td>
<td width="50%"><img src="../docs/zh-CN/images/expression.webp" alt="表情面板和大笑的角色"><br><b>做表情</b>：微笑、大笑、惊讶，也能逐块调整面部肌肉。</td>
</tr>
<tr>
<td width="50%"><img src="../docs/zh-CN/images/pose.webp" alt="姿势面板和迈步的角色"><br><b>摆姿势</b>：先选预设，再拖动关节细调。</td>
<td width="50%"><img src="../docs/zh-CN/images/anime.webp" alt="动漫风格的角色"><br><b>动漫画风</b>：写实和动漫两种风格都能做。</td>
</tr>
</table>

做好的角色可以导出为 GLB 和 OBJ。导出的文件含有第三方素材，公开发布或商用前请先看 [许可说明](../docs/zh-CN/许可说明.md)。

## 中文教程

[编辑器指南](../docs/zh-CN/编辑器指南.md) · [发型指南](../docs/zh-CN/发型指南.md) · [参考图拟合](../docs/zh-CN/参考图拟合指南.md) · [资源包](../docs/zh-CN/资源包指南.md) · [Companion](../docs/zh-CN/Companion指南.md) · [AI 助手与 MCP](../docs/zh-CN/AI助手与MCP指南.md) · [开发者指南](../docs/zh-CN/开发者指南.md)

## 自己构建

在 Windows 上准备 Node.js 22.12 或更新版本，以及 Python 3，然后运行：

```sh
npm ci
pip install markdown pillow
npm run package:zh-cn
```

压缩包会生成在 `output/portable`。各个文件的作用见 [portable/README.md](../portable/README.md)。

## 致谢

- [Avetis Zakharyan](https://github.com/azakhary) 和 [Humanoit 贡献者](https://github.com/azakhary/humanoit/graphs/contributors)：编辑器本身和 1.2.0 的全部新功能。原作者还同意这个版本从 humanoit.dev 下载角色和资源库文件
- 官方简体中文界面的译者 [@trsoliu](https://github.com/trsoliu)（[#17](https://github.com/azakhary/humanoit/pull/17)）和 [@HYQ-MSY](https://github.com/HYQ-MSY)（[#51](https://github.com/azakhary/humanoit/pull/51)）：语言切换功能和官方译文

## 许可

Humanoit 的原创代码和文档使用 [MIT 许可证](../LICENSE)，版权归 Avetis Zakharyan 和 Humanoit 贡献者所有。这里新增的翻译和启动程序同样使用 MIT 许可证。

原项目的模型、数据、美术素材和品牌**不在** MIT 许可范围内。原作者同意这个版本使用 Humanoit 的名称、标志和自有界面图片，并同意在用户接受条款后从 humanoit.dev 下载角色和资源库文件（[Issue #47](https://github.com/azakhary/humanoit/issues/47)）。第三方组件也有各自的条款，详见 [LICENSES.md](../LICENSES.md) 和它的 [中文参考译文](../docs/zh-CN/许可清单译文.md)。
