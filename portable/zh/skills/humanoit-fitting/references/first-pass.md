# 在最初十分钟拿到依据

要在 30 分钟内做出可编辑的匹配，请先完整走一遍流程，再考虑开发任何新工具。时间从实际收到需求算起。记录第一张可用渲染、第一处局部差异、第一个经得起第二个视图检验的候选，以及重新打开的时间。准备工作、失败的尝试和服务商耗时，都要计入已用时间。如果扫描还在等待，就并行用照片先做。依赖项不可用时要明确报告。

在已安装依赖的仓库中开始。浏览器命令需要 Chrome、本地**开发版**编辑器和所需的 Creator 资源包。确认它的网址来源和代码目录。在 Git 之外使用一个新的私有研究目录。这些隔离的对比不会影响用户的项目。

```sh
export HUMANOIT_URL=http://127.0.0.1:5848/editor
study=$(mktemp -d)
```

<a id="standing-drawings"></a>

## 站姿图画

```sh
node scripts/fit/drawing.mjs --front "$front" --side "$side" --back "$back" --preset asian --out "$study/body"
```

使用实际的源文件路径，没有的视图就省略。选择 `neutral`（默认）或 `asian`（Petite）。默认使用现有的插画头部。用 `--native` 显示底层头部，用 `--fixed` 固定相机。如果角色需要新的面部绑定，那是另一项工作。

打开 `fit.png`、`before.png`、两张后斜方视图和 `report.json`。依次比较 原图 → 新相机下的旧身体 → 共用姿势 → 侧面手势。即使整体重叠极好，也要检查最弱的局部裁切和两只手。查看手臂可能遮住腰部的地方的带符号边缘差、相交、脚底支撑，以及肩胛骨之间的起伏。推测出来的背部窄条，不能证明看不见的部分是准确的。在交付用的编辑器中，以同样的起始模板和输入，使用**参考图 → 图画 → 身体 + 姿势 → 自动对齐**，并核实实际结果。该命令只产生依据。

<a id="portrait-with-a-private-head-mesh"></a>

## 用私有头部网格做肖像

```sh
node scripts/precision/fit-reference.mjs "$mesh" --out "$study/source"
# 以原始尺寸打开 overview.png，填写 marks.json 中的七项。
node scripts/precision/fit-reference.mjs "$mesh" --marks "$study/source/marks.json" \
  --guard-motion --refine --out "$study/fit"
# 完整的无发扫描，在第二条命令中加上 --intensive。
node scripts/fit/portrait-proof.mjs "$study/fit/candidate.face.json" \
  --reference "$front" --compare-front --out "$study/views"
```

- 概览图为 900 × 900 px。需要时，在第一条命令中加 `--turn 90`（或 180、270）。使用从左上角算起的像素坐标对，并阅读每个顶点的标签。在实际表面上核实鼻底和下巴。如果有匹配的**拟合滑块 → 报告**，直接复用，不必重新标记。没有文件哈希的旧报告，要目视核对。编辑器也可以通过**加载标记**接受 `marks.json`。
- CLI 从 Petite 开始。要接着之前的结果做，在求解和验证命令中使用 `--baseline "$prior"`。二进制的 Creator 基准会生成 `candidate.face`，请使用实际的输出文件名。测试全新运行时，不要从现成答案开始。比较不同求解方案时，保持同样的源文件、初始身份和标记。新的基准会改变配准和可用的采样点。
- **导入之前先阅读结果。** 退出码 1 表示仍有动作警告，请检查出问题的姿势。退出码 2 表示设置或拟合失败。第一轮调整原生滑块。眨眼触发警告时，`--guard-motion` 会尝试回退相关的眼部编辑。`--refine` 会在可靠的大面积皮肤上，尝试一层稀疏而有限的精修点。两者都可能拒绝执行。查看 `guardMotion`、`points`、`motion` 和各区域的变差情况。瞳孔位置、不对称和表情要自己检查。
- **完整头部。** `--intensive` 包含受保护的动作检查和精修。按[面部指南](../../humanoit-face/SKILL.md)的说明检查 `detail.before`、`detail.after`、`detail.passes` 和 `detail.triangles`。要在固定配准下比较，使用相同的标记和基准，加上 `--edited "$candidate" --inspect-edit`，即可测量体积和三角形中心而不修改候选。
- 在 `report.json` 中，比较 `history[0].validation`、最后一个滑块步骤和 `candidate`。检查最差区域的 p90 和排除情况。`coverage` 会对照未裁剪的扫描，独立采样头顶、后脑和耳朵。`probes` 测量单个滑块试验，以及预留面部皮肤的最大位移。这些试验互相独立，也没有应用。使用任何差值之前，先确认代理模型确实有相应的结构。头发、粘连的耳朵、缺失区域和配准误差，都可能成为主要因素。
- 检查 `views/sheet.png`。它单独显示原图，并用可重复的相机显示裸头、中性角度、半闭眼、张开下颌和下颌底部的明暗。它不会配准照片、拟合色素、显示最终头发或验证接触。通过编辑器的面部文件控件载入候选，并在预期的身体上重新检查。按[面部指南](../../humanoit-face/SKILL.md)求解眼睛、嘴唇、皮肤和光照。交换文件不包含的外观设置，请用完整项目或面部预设保存。

对于清晰的单人正面肖像，`--compare-front` 会在验证报告中加入 `front.png` 和 `front.rows`。它需要本地面部特征点资源包。如果检测失败，验证结果仍然存在，命令以 1 退出。非正面视图请省略该参数。

在**两眼开口中心相距 180 px** 的共同网格上，阅读候选减去参考的差值。左右指图像方向。inward 为正，表示该眼更靠近鼻子。Y 为正，表示更低。对照图像检查眼睑开口、嘴宽、下巴高度和嘴唇接触。这些估算已去除缩放、倾斜和平移，但左右转头、表情、光照和镜头差异仍在。不要为了迎合检测器误差去雕刻。

## 得到可编辑的肖像并比较各阶段

已有写实的 JSON 面部和一张正面照片时，可以在扫描拟合之后直接使用下面的命令。它包含正面对比，因此如果只需要外观研究，上面单独的裸头验证可以省略。

```sh
node scripts/fit/portrait-style.mjs "$study/fit/candidate.face.json" \
  --reference "$front" --fit skin,brows,lighting,lips --compare-front --motion --out "$study/look"
```

打开 `look/front.png` 和 `look/sheet.png`。检查原图和最弱的角度。留意有没有形状不变而唇色变深、脸颊明暗方向互换，或新的视线不一致。每一行会写出三个文件。从最好的 **.recipe.json** 继续，可保留贴图、妆容和光照。**.face.json** 用于精修和动作检查。打开 **.humanoit**，可在 Petite 上查看私有的可编辑项目；它不含参考图。分数高或能重新打开，都不等于结果获得批准。见[阶段、侧面输入、受控备选方案和动作](../../humanoit-face/references/style.md)。

<a id="recheck-after-hand-edits"></a>

## 手动编辑后重新检查

打磨好的静态图，可能带来新的眨眼问题。保留原始 JSON 面部、编辑后的 JSON 面部和同一组扫描标记。下面的命令会在修改后的面部上重新比较，不会从头拟合滑块。

```sh
node scripts/precision/fit-reference.mjs "$mesh" --marks "$study/source/marks.json" \
  --baseline "$original" --edited "$polished" --guard-motion --out "$study/check"
node scripts/fit/portrait-proof.mjs "$study/check/candidate.face.json" \
  --baseline "$polished" --reference "$front" --compare-front --out "$study/check-views"
```

底层身份和颈部位置要保持一致。没有基准时，CLI 默认使用 Neutral。从私下保存的现有项目开始。保护机制可能会回退刻意的眼部编辑，例如虹膜高度、任一眼球的深度或眼睑开口。接受任何改动之前，比较两个瞳孔、眼睑褶皱和原来的表情。在 `guardMotion.restored` 中，查看相对打磨后面部的带符号变化。扫描干净，只说明被采样的皮肤三角形没有问题。转移已批准的修正时，要保留实际角色上的外观设置。之后再有编辑，就再检查一遍。

## 第 10 分钟

简短汇报进展，内容包括一张用户可以私下查看的对比图、最大的**具体**偏差、一个未受影响的相邻区域，以及下一项测试。说明实际从什么开始，以及交付检查是否仍来得及。例如：“正面轮廓已吻合，但后面的手指仍是直的。弯曲手指时手腕也跟着动了。我会先把手臂间隙单独处理，再改手部比例。”如果参考图不可用，或有耗时操作正在运行，请报告其状态，以及已经取得的独立依据。

- **进展正常**：有可编辑的候选或可重复的拟合、同条件视图、已找出或测试过一个能暴露问题的失败点，以及一项效果可测量的修正。只有平均分或进度条还不够。
- **换方向**：同一个偏差试了两次，既没改善也说不清原因；受保护的相邻区域移动了；或者改善只来自相机。恢复最佳检查点，分别检查对齐、控件锁定、姿势补偿、缺失几何和渲染。不要再启动一轮大范围扫描。
- **第 20 分钟前**：用同样的裁切、视图和动作，把一批修正与基准比较，选择整体更好的结果。如果需要不同的表情、新的求解器或缺少的资源，请明确说出来，并修订时间估计。
- **留出最后五分钟**：用于所要求的保存、重新打开、组装对比、遗留问题和交接。遵守用户批准关卡。到了截止时间，并不会让未检查的草稿变成匹配的结果。
