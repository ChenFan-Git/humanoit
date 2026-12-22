# 一次运行比较多个可编辑肖像

当形状已经足够像、可以评判外观，或者同一份几何换了光照就显得不对时，使用 [portrait-style](../../../scripts/fit/portrait-style.mjs)。该对比在隔离的本地 Chrome 会话中运行，以 Petite 起始模板为基础，头发隐藏。每一行都有一个可导入的私有项目。用户的编辑器、项目和资源库不受影响。

闭合嘴唇如果已有审核过的 3D 局部模型，请[先拟合几何](../SKILL.md#fit-a-closed-mouth-from-a-3d-patch)，之后的外观处理中不要再使用 `lip-shape`。

向导的 `fitPortrait` 把 `lip-shape`（只改形状）与 `lips`（只改表面）分开。这个私有命令行工具在 `lip-shape` 试验中同时处理两者。采用胜出的形状之前，请单独比较色调。

## 选择输入

- 新的拟合，使用[第一轮候选](../../humanoit-fitting/references/first-pass.md#portrait-with-a-private-head-mesh)的 JSON。编辑器需要本地 Creator 资源包和开发 URL。自动拟合必须有一张取景合格、只含一个人的正面裁切图。用第二张照片检查侧面。
- 修订时，使用最近一次良好的 `.recipe.json`。它会保留肖像贴图、眼睛和睫毛材质、妆容和场景灯光。精修的 `.face.json` 会缺少部分外观。此脚本只接受 Creator JSON；以 DNA 为基础的项目请留在编辑器中处理。
- 进行[编辑后的动作修正](../../humanoit-fitting/references/first-pass.md#recheck-after-hand-edits)时，把打磨后的 recipe 作为输入，并加上 `--head corrected.face.json`。这会替换整个头部，包括睫毛样式和牙齿几何。修正文件必须来自这同一轮。仅凭预设名称相同，不能确定两个 recipe 可以互换。

## 建立一个可重复的基准

从只包含主体的正面裁切开始。在仓库之外设置一个已存在的私有父目录。每次运行都会新建一个输出目录。

```sh
export HUMANOIT_URL=http://127.0.0.1:5848/editor
study=$(mktemp -d)
node scripts/fit/portrait-style.mjs "$face" --reference "$front" \
  --fit skin,brows,lighting,lips --compare-front --motion --out "$study/first"
```

**再次修改形状或颜色之前，先检查光照。** 光照阶段除了当前设置，还会测试多种布光。如果基准偏蓝、额头过曝，或脸颊明暗方向相反，先比较一个中性设置。使用下文的备选方案命令，以原始面部和 `{"neutralLight":{"lighting":{"light":"softbox","lightAngle":-15,"keyElevation":25}}}` 作为测试。选择阴影方向一致、高光颜色可信的那一行，再从该行的 recipe 重新运行皮肤拟合。大范围的光照求解，可能会保留一个糟糕的光色选择。

自动阶段会按给出的顺序逐步累加。省略 `--fit`，可以在不重新拟合的情况下做受控对比。每个阶段的结果都可以作为新的起点。

| 阶段 | 何时使用 |
| --- | --- |
| `skin` | 从裸几何开始，估计皮肤、虹膜、睫毛和妆容。已有的唇部图会受到保护。 |
| `complexion` | 拟合皮肤，同时保留已确定的眼睛和嘴唇选择。用它代替 `skin`。 |
| `lighting` | 测试光照调整，同时保护几何。检查两侧脸颊、眼窝、上唇和下巴底面。亮度分数变好，也可能带来偏色。 |
| `lips` | 在头部形状不变的情况下，提取唇部表面。检查嘴角、接触线、光泽和边缘柔和度。唇缝不确定时，在“拟合嘴唇”中修正描线。 |
| `mark` | 求解皮肤之后，对原始正面裁切中一个已核实的标记，加上 `--mark x,y,radius,amount`。坐标和半径的单位都是像素，强度大于 0 且不超过 1。 |
| `shape`、`eyes`、`brows`、`lip-shape` | 这些可能改变头部几何。要分别测试，并比较侧面和动作。如果嘴唇形状也需要修正，用 `lip-shape` 代替 `lips`。 |

检查 `report.json` 中的警告、被跳过的阶段和 `headChanged`。选择之前，先阅读 `variants[].comparedTo` 和 `worsened`。例如，唇部图可能改善细节，却让嘴比参考图更宽、更红或更亮。在固定曝光下比较唇色和开口。重新塑造嘴形之前，先降低提取图层的强度，或回到嘴唇阶段之前的那一行。某个阶段可能会拒绝执行。即使后面的结果分数更高，也要保留最后一行可信的结果。

## 单独测试深度

只用正面拟合，会让重要的深度控件不参与求解。给 `shape` 提供与**左**或**右**槽位相同的、未镜像的侧面图。“左”照片中，鼻子朝向图像左侧。可以提供一侧或两侧。留出一个额外角度用于检查结果。缺少侧面边缘会让运行停止。

```sh
node scripts/fit/portrait-style.mjs "$face" --reference "$front" --left "$left" \
  --fit shape --compare-front --motion --out "$study/depth"
```

在 `fit.stages[].info.results` 中检查侧面误差，然后在对应角度下检查正面、原始侧面和留出的视图。在一次回放中，侧面间隙从 11.8 px 降到 5.2 px，而归一化的正面鼻部误差却从 4.6 px 升到 11.4 px。出现这种情况时，保留之前的形状。相机位置记录在报告中。私有项目只保存面部，不含画板。

## 从同一检查点比较备选方案

以当前 recipe 为起点，设置绝对数值。例如，如果图像反差过大、嘴唇过亮，就把这两个假设分开测试。下面的数字只说明格式，并非针对某张参考图的建议。

```sh
cat > "$study/variants.json" <<'JSON'
{
  "fill": {"lighting":{"fillPower":110}},
  "matte": {"look":{"lipGloss":25}},
  "lash": {"look":{"creatorLashes":{"UpperLength":0.7,"Clumping":0.4}}}
}
JSON
node scripts/fit/portrait-style.mjs "$study/first/lips.recipe.json" \
  --reference "$front" --variants "$study/variants.json" \
  --compare-front --motion --out "$study/compare"
```

最多使用六个短名称，以字母开头，后面可用字母、数字、连字符或下划线。每个备选方案都从同一个最终拟合行开始；如果没有运行任何阶段，则从输入开始。要合并两项修改，请新建一个同时包含两个数值的方案再比较。“无变化”警告表示渲染图逐字节相同。请检查当前生效的材质路径，以及所请求的设置是否与基准不同。

- `look` 接受 studio 的皮肤、眉毛、眼睛、嘴唇和点缀控件。当 Creator 眼睛生效时，把 `eyeSource` 设为 `studio`，才能调整程序化虹膜字段。修改共用虹膜会清除对应的左右覆盖设置。两只眼睛都要检查。
- `look.creatorMakeup` 更新命名图层，例如 `{"Eyes":{"Type":"CatEye","Opacity":0.5}}`。确认该图层已启用。大多数睫毛和妆容控件的范围是 0 到 1。
- 使用睫毛片时，把 `"head":{"lashes":"LongCurl"}` 与 `"look":{"creatorLashes":{"bEnableGrooms":false}}` 配对。单根纤维控件需要启用毛发。`"head":{"lashes":"default"}` 会恢复自然毛发路径。
- `head.values` 改变共用的形状滑块。`head.anatomy.left` 和 `.right` 对应角色自己的左右侧。修改任一项之后都要重新检查动作。`lighting` 接受 `light` 下的场景氛围、灯光旋转、仰角、曝光和场景增益。不要把不同光照下检测到的特征点变化，当作网格移动的证明。

只有**一个**包含眼部几何的命名方案时，加上 `--eye-steps`，可以测试该编辑本身，以及其眼部滑块变化的 75%、50%、25% 和 0%。补丁的其余部分会保留，包括非眼部几何、睫毛和妆容。它会自动启用 `--motion`。如果问题另有原因，即使 0% 也可能不通过。选择能可信地解决问题的最小编辑。加上 `--expressions` 可查看完全微笑、眨眼和张开下颌。最终近看时使用 `--size 1024` 或 `--size 1280`。做测量对比时，分辨率要保持一致。

## 选择并转移

在 `sheet.png` 中，比较原图、正面、斜侧、侧面、半闭眼和微笑。检查原尺寸裁切。原图那一格未经配准。可选的 `--compare-front` 会使用本地面部检测器，增加 `front.png` 和归一化网格上带符号的特征点差值。每一项建议的修正，都要在目标视图中用眼睛核实。`report.json` 中 PNG 哈希变了，并不能说明结果好了多少。

`front.rows[].toneDelta` 是候选减去原图的差值，单位为 8 位显示值。cheek balance（脸颊平衡）是屏幕左侧亮度减右侧亮度。lip brightness（唇部亮度）和 redness（红度）是下唇与脸颊平均值之比较，分别使用亮度和红减绿。highlights（高光）是下唇第 90 百分位与中位数之差。检查遮挡、面部彩绘和反射光。没有读数表示未知。绝对误差增加达到 2 个归一化像素或 8 个色阶时，脚本会标记出来。这些只是提醒你去看。即使只改变光照，检测到的嘴部也可能移动。

改变形状之后使用 `--motion`。`cleanCandidates` 列出相对底层预设通过了采样测试的最终阶段和备选方案。列表为空时，退出码为 1。只有基准干净，不能说明有风险的编辑合格。检查每一行的 `motion.flags` 数量，并用它的 `motion.report` 键在 `report.json` 中查看对应的扫描结果。只要有一个方案安全，即使另一个失败，整体退出状态也可能显示成功。扫描干净，也检测不出相似度错误、不同网格之间的接触或多余的阴影。请检查渲染出的过渡过程。

在隔离的项目中打开所选的 `.humanoit`；获得授权时，也可以在目标角色上使用**面部 → 形状 → 面部预设 → 导入面部**。该存档包含起始模板上的可编辑肖像，不含原始照片、原来的身体、服装或头发。应用时确认光照选择。在要求的相机、光照和表情下，重新检查组装完整的角色。文件要保密。
