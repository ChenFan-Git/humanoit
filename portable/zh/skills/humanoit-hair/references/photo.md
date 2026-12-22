# 根据肖像快速制作可编辑的发型

面部毛发请使用[胡须和小胡子流程](beard.md)或 `humanoit://beard`。

打开实际图像。分别描述分缝、朝脸开口、露出哪只耳朵、刘海、弯折间距、前侧发梢和后侧。匹配颜色之前，先选定决定结构的路径。在 Git 之外使用一个新的私有文件夹。要衡量速度时，在读照片之前开始计时。分别记录第一次渲染、最后一次渲染、试验次数和缺陷。

## 根据参考图重建发型

要还原特定的波浪或分缝，从这里开始。原生步骤在操作者的电脑上运行，不会通过 MCP 发送照片、可执行文件或路径。它需要 Node、带 Pillow 和 NumPy 的 Python 3.10+，以及按下文**在本地测量卷曲**构建的本地 GroomLab 核心。没有该核心时，直接以相对头皮的 mm 编写命名路径，使用 `reference` 系列。输入文件和结果在 Git 之外私密保存。每一轮使用一个新文件夹。

1. 取得两张已批准、未裁剪的 hair-front 和 hair-side 图像。每张都以眼睛、鼻子和下巴对齐，并对照已拟合的头部检查比例。使用端正、接近正交的视图。在每张源图中标出头皮中心的投影位置：正面以两眼之间为中心、约在眼线上方 9 mm，侧面在上耳附近。有实测头部尺寸时优先使用。正面的起始比例为两外眼角的跨度除以 92 mm。每个视图都用另一个独立距离检查。左侧面图中，鼻子朝左。只有一张正面时，省略侧面，并标注深度未经验证。
2. 在图像旁边写一个研究文件。坐标使用按 EXIF 旋正后的完整像素网格，原点在左上角。下面的数字只说明格式，请为每个对象替换校准值和标记。遮罩为黑底白发，尺寸与照片相同。也可以去掉 mask 字段，在 Python 命令中加上 `--hair-model "$HAIR"`，使用本地 MediaPipe 模型。检查遮罩，尤其是暖色皮肤附近、分缝、透明的发梢和衣服。需要修正时，编辑输出遮罩的副本。

~~~json
{
  "views":[
    {"angle":"front","image":"front.png","mask":"front-mask.png","center":[512,340],"pxPerMm":2},
    {"angle":"left","image":"profile.png","mask":"profile-mask.png","center":[506,344],"pxPerMm":2}
  ],
  "count":480,"auto":64,"lockPaths":1,"bake":true,
  "finish":{"name":"Waves study","color":"#804025","rootColor":"#482219","accent":"#ac653e"},
  "tracks":[
    {"mode":"paired","lock":{"name":"Cheek","width":18,"depth":9},
     "front":[[552,160],[658,216],[688,370],[666,480],[706,596],[676,692]],
     "left":[[396,164],[394,220],[436,374],[424,484],[382,600],[354,696]]},
    {"mode":"paired","lock":{"name":"Temple","width":19,"depth":11},
     "front":[[544,144],[664,198],[708,358],[698,472],[734,580],[708,680]],
     "left":[[432,148],[424,202],[454,362],[442,476],[414,584],[382,684]]}
  ],
  "layers":[{"between":["Cheek","Temple"],"name":"Face frame","count":3,"lock":{"variation":0.55}}]
}
~~~

~~~sh
sh scripts/fit/build-reference-guides.sh "$SRC" "$BUILD" "$H/native"
"$PY" -B scripts/fit/reference-hair.py "$H/study.json" "$H/native/reference-guides" "$H/pass1"
~~~

3. 自动基准：省略 tracks 和 layers。GroomLab 会在制作时所用的同一个近似椭球上生长引导线。`count` 预算为 16–1000 个发根。`lockPaths` 取 −1 为自动，1 为追踪发束，0 为普通引导线生长。支持时，`bake` 会应用测得的波浪。在 native.json 中查看各条路径和拟合残差。报告中的计数区分了检测到、三角化和选中的引导线。即使是波浪发，追踪到的卷曲数也可能为零。选择器最多保留 `auto` 条互不相同的有效路径，默认 96。调整 `minLength`（mm），或用宽度、深度和权重设置 `support`。命名覆盖增加时，减少自动支撑。连同 layers 在内，最多保留 128 个发束。
4. 打开每张 *-paths.png。蓝色为自动路径，绿色为命名路径和图层，橙色为你的笔触。比较头顶、分缝、眉部接触、太阳穴外翘、脸颊开口、耳边分流、向外的峰、反转和内卷的发梢。后侧发束的投影可能越过面部，因为叠加图也会显示被遮住的引导线。笔触要从发根画向发梢。为每条轨迹选择合适的模式。
   - `hint` 给原生求解器提供一个方向，不需要 lock 字段。
   - `fit` 对一个或多个视图中的命名笔触，使用 GroomLab 的外壳抬升和杆拟合。在提供的每个视图中描同一个发束，各视图的点数可以不同。以求解器像素为单位，检查覆盖率和平均误差。过短或拟合差的路径需要重画。
   - `paired` 使用正面和一个侧面上互相对应的站点。把同样的解剖弯折，以同样的顺序放在对应高度。正面提供 X，侧面提供 Z，两者都提供 Y。高度相差超过 10 mm 会让求解停止。看不见的深度要记录假设。配对轨迹不经过杆拟合，同时也会引导自动走向。
   - `layers` 在相邻发束之间插值，要求点数相等、站点对应。分缝、前景和背景要分开。做吹风造型时，在不同高度添加重叠路径。先画大的转折。不要在已描出的波浪上再叠一层整体卷曲。默认 `curled:true` 会在接触过程中保留已画出的弯折，不会额外增加转数。
5. 打开 report.json，并检查投影路径。把精简的 design.json 作为 `humanoit_design_hair` 的 design 参数。reference 系列会严格使用这些发束。没有测量的边缘，其平均值为 null。如果超出 MCP 数据包上限，减少支撑，或在本地导入 editable/style.hair。应用之前先保存检查点。在播放暂停时，请求 `humanoit_measure_hair_guides`，例如 `{"groups":["Cheek","Temple"]}`。它会返回每组 24 个中心点（肖像坐标，mm）、带符号的发梢位移，以及相对原始发丝资源（含所有编辑和绑定）的最大中心偏移。在当前角色上与 fit-preview 比较。这里没有任何数字能确定相似度。

### 在已保存的角色上私下重现拟合

使用可信的本地开发后端、Chrome 和已授权的打包项目副本。它会在隔离的浏览器中，运行编辑器的提案、应用和测量处理程序，截图和对比代码与向导相同，并且不影响正在使用的项目和向导状态。用短横线代替 design.json，可以测试已保存的基准；用带命名分组的导出 .hair，可以验证往返是否一致。

~~~sh
node scripts/fit/review-guides.mjs "$URL" "$PROJECT" "$H/front.png" "$H/profile.png" "$H/pass1/design.json" "$H/view1"
"$PY" -B scripts/fit/check-guides.py "$H/study.json" "$H/view1/settled.json" "$H/check1" Cheek Temple
~~~

省略名称会检查所有命名笔触。检查器把沉降后的中心线投影为青色，把输入标记显示为橙色。配对轨迹按相等的投影弧长比例排名，部分拟合按最近路径距离排名。它看不到遮挡，也无法诊断实际的头皮覆盖。还要检查渲染图。下颌以下的源偏移较大，提示应检查肩部走向和衣服；偏移小而轮廓不对，提示应修正输入标记、分缝、厚度或校准。拒绝头皮空洞、悬空的刘海、同步弯折、塌陷的内卷和穿过衣领。每次改动头部、服装或头发之后，重新检查两个视图。在运行中的向导里，批准使用向导自己的 fit-preview 和 review-sheet。

## 第一版草稿

使用项目自带的 Node 依赖。可选的照片步骤使用 Python，需要 MediaPipe Tasks、NumPy、Pillow，以及已安装的本地面部特征点和头发分割模型。不下载任何内容，也不使用在线服务。遵守输入素材的条款。把 H 设为私有研究目录，并使用模型的实际路径。

~~~sh
"$PY" -B scripts/fit/photo-hair.py "$PHOTO" "$FACE" "$HAIR" "$H/scan"
~~~

把 scan/mask.png 放在照片旁边查看。检查刘海、浅色碎发、衣服和发梢。编辑 scan/design.json 的**副本**。扫描器会估计长度、两侧宽度、抬升和三个 sRGB 色样，并按长度猜测 crop、bob 或 layers。**family、tuck、part、fringe、wave 和 root length 要自己选择。**基础色不要包含高光，并在影棚灯光下检查结果。如果遮罩丢失了发梢，要修正 ends，**并且**删除或修正错误的行。照片被截断时，无法测得发梢。

没有模型时，手写一个小型设计。例如：

~~~json
{"family":"waves","name":"Chestnut study","part":11,"fringe":"open","tuck":"right","ends":[-246,-235],"backEnd":-249,"wave":13,"period":131,"color":"#503428","rootColor":"#301d17","rootLength":19,"accent":"#946447","front":[[80,-79,83],[0,-106,105],[-130,-122,120]],"profile":[[60,-106,94],[0,-116,90]]}
~~~

只包含测量过的行。只有一张肖像时省略 profile，并把后侧视为推测。每次尝试都使用全新的目标文件夹。

~~~sh
node scripts/fit/design-hair.mjs "$H/design.json" "$H/v1"
node scripts/fit/preview-hair.mjs "$H/v1/style.hair" "$H/v1/views.png" http://127.0.0.1:5848
~~~

预览需要可信的本地 Humanoit dev:backend URL、Chrome 和已安装的角色资源包。填写实际端口。它会在标准角色上打开临时的隔离 QA 编辑器，导入存档，并截取沉降后的正面、斜侧和侧面。绝不要对已配对的用户标签页使用此脚本。运行中的向导，请在正确的项目上使用下面公布的 MCP 工具。头部或服装改变之后，重新检查实际目标。

## 设计控件

- **bob**（波波头）用于内扣的下颌长度，**straight**（直发）用于长直垂落，**layers**（层次）用于错落的发梢，**waves**（波浪）或 **curls**（卷发）用于周期性变化，**crop**（短发）用于短而顺的发型。**ponytail**（马尾）、**bun**（发髻）和 **braid**（辫子）是收拢式的起始结构。扎束处、后侧和后颈要分别检查。辫子只是表现出编织的发束，请仔细检查交叉处。
- 以头皮中心为原点，单位 mm。端正的正面照片中，用两外眼角的像素跨度除以 92，估计每毫米像素数。原点设在两外眼角中点、眼线上方约 9 mm 处。X 为正表示观众右侧，Y 向上，Z 朝向鼻子。侧面图要单独换算比例，以耳朵位置作为近似的深度原点。需要精确时，在目标头部上对齐。
- **part**（分缝）X 为 −48…48。**fringe**（刘海）为 open、wispy、blunt 或 curtain。**tuck**（别发）为 none、left、right 或 both，按正面露出的耳朵判断。**ends** [左 Y,右 Y] 和 **backEnd** 是垂落发束的带符号高度。散发使用低于 −75 的值。**lift** 0…40，**spread** −12…40，**forward** −40…50。**wave** 振幅 0…32，**period** 55…300。单位都是 mm。收拢式和短发有自己的走向。**seed** 固定随机变化。
- **front** 行为 [Y,左 X,右 X]，**profile** 为 [Y,后 Z,前 Z]，每个视图最多 32 行。要包含太阳穴、耳朵、下颌和下部波浪。拟合器会独立移动已有的横截面。报告以 mm 给出带符号的边缘误差，为候选减目标。缺失的行，每条边计 50 mm。没有任何行时，零表示未测量。这些是接触之前的估计值。接受之前，检查两张实际图像。轮廓很好，也可能掩盖方向错误、头皮外露或耳边空隙被封住。
- 在 report.json 中读取准确的名称。用名称、宽度、深度、点和可选的 pin 添加 **locks** 条目。使用已有名称会替换一条路线，使用新名称可添加一缕碎发。显式路径不受轮廓拟合影响。用 **omit** 和准确名称去掉不需要的路径。见[路径坐标](author.md)。交叉处要给出独立的深度变化。改动较大时，在 paths.locks.json 上工作，并用 author-hair.mjs 重新生成。保留原始设计和完成的存档。重建基底会改变引导线的归属，并重置笔刷成果。
- **color**、**rootColor** 和 **accent** 使用 #RRGGBB。用 **rootLength** 0…100 mm 显示新长出的发根。**gloss** 0…100。要区分阴影和色素。只改材质，无法补上缺失的波浪。
- 以同样的面部比例检查参考图和渲染。比较中央开口、外轮廓、每一处转折、接触和长度。修正一个结构性原因，重新渲染，保留更好的一对。最终存档要保密。目前未编目的纯发丝输出带有编辑器的仅限研究用途限制，不要绕过。

## 已配对的编辑器

服务器公布了相应工具时，用 {"design":{"family":"bob","part":8}} 调用 humanoit_design_hair，计算一个提案，并检查分组和带符号的残差。它不会改动项目。保存检查点之后，用返回的提案令牌调用 humanoit_apply_hair_design。有改动后要重新提案。截取实际的头部三联图；长发还要截取更宽的画面。向导运行期间，只有统筹者可以写入。绝不要把数值估计或 QA 假人当作批准。

### 不重建的细化

- **opening** −15…26 mm 会把修饰脸型的发流向两侧和后方移动。**turnIn** −16…36 mm 会让散发的末段向内卷，负值使发梢外翘。替换大量路径之前，先试这两项。深色波波头可试 opening 15 和 turnIn 23。检查几何之后，再调整 **width** 30…210、**strandDepth**、**frizz** 和 **tipFullness** 0…100。
- 显式发束的覆盖设置接受 **weight**、**tint**、**rootLength** 和 **stagger**，见路径指南。包括保留下来的生成路径在内，最多 128 组。在 MCP 中使用精简的设计，整个请求保持在 64 KiB 以下。残差为 null 表示缺少边缘。延长较短的一侧之前，先确认它确实到达了那一行。
- 实时提案只能使用一次。先用 `{"proposal":"P"}` 发送 `humanoit_apply_hair_design`，再用 `{"revision":"R","groups":["Left frame 1"],"adjust":{"lower":-5,"forward":8}}` 发送 `humanoit_fit_hair_groups`。使用实际返回的 P、R 和名称。省略 groups 表示全部。每次成功编辑分组后，都要更新 R。width、lower、crests 和 depth 为相对百分比，crown、part、front、drop 和 forward 为 mm。替换任何内容之前，先检查过期的结果。这里绝不要传入向导的 revision 或发型列表的 revision。
- “新建人物”中，使用已批准的 hair-front 和 hair-side 图像。把精简的设计交给统筹者。统筹者用当前的 wizardId、revision、nodeId "hair"、slot "fit-preview" 和 capture {}，通过 `humanoit_wizard_publish` 发布沉降后的对比，再读回配对图。其他角度只用于诊断。尊重用户的批准、当前节点和资源条款。

### 测量沉降后的预览

~~~sh
"$PY" -B scripts/fit/photo-hair.py "$PHOTO" "$FACE" "$HAIR" "$H/check1" --review "$H/v1/design.json" "$H/v1/views.png"
~~~

检查两张遮罩。在 review.json 中查看共有和缺失的行、左右误差和发梢差值。正值表示更靠右或更高。比例假定两外眼角相距 92 mm，因此数值是估计值。在共有的行上比较各次试验，并报告缺失的覆盖。如果配准可靠，在新文件夹中试用新的 check1/design.json。它能修正较小的边缘和发梢误差，但无法诊断错误的分缝、被遮住的发束或选错的系列。如果侧面或内部变差，保留之前的候选。

向导中，使用原始的 2400 × 2400 “头发” fit-preview 图，以及产生该拟合结果的设计。脚本测量的是正面的已批准图和拟合图。仍要在未修改的图上检查侧面配对，并展示整张图供审核。

~~~sh
"$PY" -B scripts/fit/photo-hair.py "$SHEET" "$FACE" "$HAIR" "$H/check-wizard" --wizard "$H/v1/design.json"
~~~

### 接受宽度匹配之前，先检查两侧

描出每侧的外边缘，以及从太阳穴到眼睛、脸颊和下颌的朝脸边缘。检查有没有许多发丝同时改变方向。在参考图上比较同样的高度。共有行的平均值很低，也可能藏着可见的凹陷、缺失的覆盖，或头发内部的弯折。

- 在 `review.json` 中阅读 `warnings` 和全部四条 `contours`。径向误差为正，表示离面部中心更远，两侧皆然。检查每 10 mm 采样一次。在每个中心点，先取上下各 40 mm 处两点的连线，计算中心点相对连线的向内偏移，再与参考图中的同一偏移比较。`excessDipMm` 报告最大的多余内弯。估计值达到 3 mm 时，脚本会标记出来供检查。窗口不完整或缺少边缘时，需要人工检查。刘海、不对称的剪裁、不同的脸型和遮罩误差，都会影响这项检查。
- 需要平顺垂落时，使用 bob 或 straight，wave 取 0…4。本来就有的波浪和别发要保留。如果外轮廓吻合，而开口在脸颊高度合拢，先在生成的前侧发束上增大 **cheek**（−15…18 mm），再考虑改变整体宽度。只有在直发、开放、未别发，且两侧误差一致时，检查才会建议这项调整。单侧缺陷，请调整命名的前侧路径。重新检查沉降后的侧面和后颈。
- 如果两条轮廓之间仍有折痕，用省略了 front 行的诊断副本作比较。弯折消失，说明与轮廓拟合有关；弯折仍在，则检查生成路径、耳边走向和头部接触。如果引入了新的波浪，即使数值改善，也绝不要接受。
- **variation** 0…1 增加固定种子的发丝分离和更饱满的发梢。生成的波波头默认为 0.75，其他系列和显式路径默认为零。可以按路径单独设置来覆盖。先修正形状，再调整它。

## 卷曲发束

找出第一处弯折、每个可见发束转了几圈、哪些发梢向内，以及哪些发根保持平直。肩部接触之后，比较已批准的正面和侧面。显式路径优先于 family、wave、period、turnIn 和轮廓拟合。检查提案警告。要得到连贯的卷曲，使用下面任一途径。

- **当前项目。** 保存检查点。调用 `humanoit_list_hairstyles`，取得 `current.revision` 和 `current.groups`。在有文件权限且播放暂停时，用下面的示例调用 `humanoit_curl_hair`。局部编辑使用准确的分组名；也可以省略 groups，使用区域 all、sides、back 或 fringe。区域按头皮位置选择。默认会保护在 −55 mm 以上结束的未点名短发束；要卷曲某个短发束，请明确写出名称。结果会返回新的 `current`、改动的分组数，以及分辨率受限的分组数。
- **新设计。** 在 `humanoit_design_hair` 或 design-hair.mjs 的设计中，设置同样的 `curl` 对象。卷曲在轮廓拟合之后执行，可能改变显式路径，请重新检查残差。导出的路径已经包含卷曲。
- **手动操作。** 头发 → 编辑发型 → 卷曲发束。选择“分区”和“发束分组”，调整预设，再“应用卷曲”。再次试验之前先撤销。旧的“卷曲”滑块会让各条引导线独立变化。

~~~json
{"expected":"CURRENT_REVISION","zone":"all","curl":{"preset":"hollywood","radius":13,"pitch":126,"start":0.47,"phase":125,"direction":"mirror","tip":0.92,"roll":20,"flatness":0.24,"variation":0.2,"keepLength":true}}
~~~

预设有 blowout、hollywood、beach、ringlets 和 coils。radius 和 pitch 的单位为 mm，pitch 是每转一圈的引导线长度。start 是保持平直的比例，0–0.94。phase 以度为单位，决定转折在哪里结束。direction 为 mirror、reverse、left 或 right。flatness 0–1，把圆形螺旋变为平面波浪。tip 0–2，缩放末端半径。roll −35…45 mm，使发梢外翻或内卷并抬起。variation 0–1，使整个发束错开。保持长度会缩短垂落的范围。细密的螺旋卷可能需要更短的发束，因为编辑器只采样 24 个站点。工具会增大过密的 pitch，并报告有多少组受到限制。

**每次实时调用都会再叠加一次卷曲。** 比较设置之前，先撤销或恢复检查点。任何手动编辑之后，重新列出。检查沉降后的侧面，看有没有笔直的尾部、交叉的发梢或穿过衣领。需要时，单独调整后侧分组的 roll 和 phase。视觉上是否批准，由用户决定。

### 在本地测量卷曲

浏览器和 MCP 的卷曲控件不需要外部程序。图像测量使用可信的本地构建：[Apache-2.0 许可的 GroomLab 核心](https://github.com/thekesslereffect/groomlab/tree/596391487a37e20f6216fed06666a637609be96e)（0.55.0）。源代码、构建和输出都使用 Git 之外的私有路径。阅读上游的构建说明和第三方声明。在装有 CMake、Ninja 和 C++17 编译器的 macOS 上构建一次，或复用已有的、匹配的可移植静态构建。

~~~sh
cmake -G Ninja -S "$SRC" -B "$BUILD" -DCMAKE_BUILD_TYPE=Release -DGROOMLAB_USE_TBB=OFF -DGROOMLAB_BUILD_TESTS=OFF -DGROOMLAB_BUILD_BLENDER_HELPER=OFF -DGROOMLAB_BUILD_PYTHON=OFF -DGROOMLAB_BUILD_CAPI=OFF -DGROOMLAB_BUILD_ALEMBIC=OFF -DGROOMLAB_BUILD_ARNOLD=OFF -DGROOMLAB_BUILD_PROCEDURAL=OFF -DGROOMLAB_BUILD_RENDERMAN=OFF
cmake --build "$BUILD" --target groomlab_core
sh scripts/fit/build-curl-probe.sh "$SRC" "$BUILD" "$H/probe"
"$PY" -B scripts/fit/photo-hair.py "$SHEET" "$FACE" "$HAIR" "$H/check-curl" --wizard "$H/v1/design.json" --curl-probe "$H/probe/curl-probe"
~~~

使用原始的“头发” fit-preview 图。只有单张肖像或 --review 三联图时，只评分正面。在 curls.json 中查看方向摆动、周期占比、图像波长和警告。这些是根据遮罩得出的估计值，受光照、裁切、细纹理和视角影响。比较时使用同样的裁切。支持时，curl-trial.json 是一份单独的建议，原设计会保留；其中的设置是有限范围的启发式结果，请在副本上测试。绝不要仅凭分数直接应用。没有自动建议时，表示需要人工查看依据。可执行文件只留在本地；未审查其依赖之前，不要再分发链接后的二进制文件。
