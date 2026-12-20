<h1 align="center">Humanoit 中文整合版</h1>

<p align="center">在浏览器里捏 3D 角色：脸型、发型、穿搭、姿势、表情。<br>解压，双击，就能启动。</p>

> **这是非官方的简体中文修改版。** 原项目是 [azakhary/humanoit](https://github.com/azakhary/humanoit)，作者 Avetis Zakharyan。原作者没有参与、也没有认可这个版本。中文版的问题请在本仓库反馈，不要去打扰原作者。英文原版说明见 [README.md](../README.md)。

<p align="center"><img src="../docs/zh-CN/images/overview.webp" width="70%" alt="中文版编辑器：左侧是服装面板，右侧是穿毛衣和格子裙的 3D 角色"></p>

## 和原版有什么不同

| | 原版 | 中文整合版 |
| --- | --- | --- |
| 界面和教程 | 英文 | 简体中文，7500 多条译文，包括报错提示 |
| 启动方式 | 安装 Node.js，在终端运行命令 | Windows 上解压后双击 EXE |
| 运行环境 | 自己准备，或由 Companion 下载 | Node.js 和 Python 已经打包在内 |
| 项目文件 | `.humanoit` | 格式相同 |

<p align="center"><img src="../docs/zh-CN/images/compare.webp" width="80%" alt="同一个面部面板的英文原版和中文版对比"></p>

## 下载和启动

1. 打开本仓库首页右侧的 **Releases**，下载 `Humanoit-zh-CN-v1.1.0-Windows-x64.zip`。
2. **完整解压**到较短的路径，例如 `D:\Humanoit`。
3. 双击 **启动 Humanoit 中文版.exe**，几秒后会用 Chrome 或 Edge 打开编辑器。
4. 第一次使用时点 **新建项目 → 连接 → 允许连接**，阅读条款后下载角色文件，最多约 186 MB。

<p align="center"><img src="../docs/zh-CN/images/launcher.webp" width="436" alt="启动器窗口，显示“正在运行”"></p>

需要 64 位 Windows 10 或 11，以及桌面版 Chrome 或 Edge。启动器没有购买代码签名证书，Windows 可能会弹出提醒，请先确认文件来自本仓库。

第一次启动时，程序会从原作者网站 humanoit.dev 下载约 4 MB 的界面图片。角色文件来自 Epic Games 等发布方，按条款不能转发。这两类文件都不在压缩包里，由每个人的电脑直接下载。完整说明见 [使用说明](../docs/zh-CN/使用说明.md)。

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

## 许可

Humanoit 的原创代码和文档使用 [MIT 许可证](../LICENSE)，版权归 Avetis Zakharyan 和 Humanoit 贡献者所有。这里新增的翻译和启动程序同样使用 MIT 许可证。

原项目的模型、数据、美术素材和品牌**不在** MIT 许可范围内，第三方组件也有各自的条款，详见 [LICENSES.md](../LICENSES.md) 和它的 [中文参考译文](../docs/zh-CN/许可清单译文.md)。
