# 照片级材质审核

目标是：即使近看，观众也会把这件服装当成照片。风格化的参考图可以决定设计，而真实织物决定表面。请评判编辑器里那份会动、有光照的实际资源。一张可信的平面纹理，或一次成功的贴合测试，都只证明了结果的一部分。

## 建模之前

按区域列一份简短清单。确定机织还是针织、厚度、纱线方向、可测量的重复单元、染色变化、磨损、透光和高光宽度。把观察结果与猜测分开。追踪接缝、高光边缘、褶皱和接触处发生了什么。先在中性光照下，把大轮廓和中等褶皱做对。

| 材质 | 需要还原的依据 |
| --- | --- |
| 罗纹针织、汗布和抓绒 | 在已知宽度内数罗纹或针数。纹理方向要随袖子和袖口转动。V 形线圈、捻度、起球和掠射绒毛要保持各自不同的尺度。 |
| 牛仔布、法兰绒和格纹 | 在版片尺度上对齐斜纹方向、起绒和织入的颜色。磨损只出现在外露的纱线、膝盖和凸起的接缝上。口袋要按正确的布纹裁剪。 |
| 蕾丝、网纱和丝绸 | 在轮廓、透射光和阴影中保留孔洞、底布、扇贝边和纱线密度。从两侧测试深度顺序和视觉上的不透明度。 |
| 皮革、橡胶、帆布和金属 | 把毛孔与弯折纹、哑光鞋底、织物鞋面、抛光斜边和缝线区分开。检查移动的反光是否扫过正确的表面。 |

## 在本地匹配项目织物

在“新建人物”中，使用 `humanoit://wizard` 和 `humanoit://clothing`，以及下面的项目工具。参考图、贴图、验证图和项目文件要保密，不得放进 Git、网页构建和安装程序。使用原创的程序化材质或已授权的私有输入。完全跳过“资源库”部分。在向导流程中，绝不要上传参考图、使用厂商小样或花钱生成材质。

1. **先把素色裁片定下来。** 调参之前先选定力学上的 `fabric`，因为更换面料可能会重置覆盖设置。在缝制图层上，用 `{"id":"INSTANCE","region":"cap"}` 读取 `humanoit_list_outfit`，换成实际的图层 ID 和区域 ID。读取物理控件，并一次只改一项。例如，用 `{"version":"V","id":"INSTANCE","region":"cap","changes":[{"group":"physical","key":"bend","value":18}]}` 调用 `humanoit_adjust_garment`，会改变局部弯曲。重新求解，并比较袖山和袖口。重量单位是 g/m²。NeDO 会把经向、纬向和剪切平均成一个刚度，不要根据可见的布纹假定它有方向性力学。固定点和焊接边界可能限制响应。
2. **在可见的版片上读取表面处理。** 用 `{"id":"INSTANCE"}` 调用 `humanoit_inspect_garment_material`。比较 `fabric`、`shader`、`liveShader`、`panelGrain`、`rotation`、比例，以及每张贴图的来源和状态。把 `textile` 的重复单元与 `yarnPitchMm` 对照，并查看 `channels`，了解哪些贡献在覆盖之后仍然有效。`whole` 上的默认值可能标为 unobserved（未观察到），请检查实际的版片。处理正在加载、失败或回退的纹理。纹理处于 active，只能确认已绑定。在固定曝光下比较渲染效果。
3. **匹配纱线。** 光学表面可选 `fineWoven`、`brushedKnit` 或 `washedTwill` 等着色器。切换之前先检查覆盖设置。`yarnPitch` 的单位是每根纱线或每针的毫米数，`rotation` 的单位是度；分别调整 `fiberNap`、`dyeVariation`、`specularStrength`、`weaveNormalStrength` 和 `weaveContrast`。每次修改后重新读取服装版本 V。`whole` 可能会覆盖多个区域。先保存检查点，从单块版片开始。深色布料上出现白色亮斑时，保持染色和光照不变，先降低纤维光泽，再测试更高的粗糙度。如果这些修改之后仍有一道硬棱，在两个掠射主光下检查裁片和法线。不要用更强的纹理去掩盖相交的裹边。

~~~text
humanoit_adjust_garment {"version":"V","id":"INSTANCE","region":"cap","shader":"fineWoven","changes":[{"group":"material","key":"yarnPitch","value":0.31},{"group":"material","key":"color","value":"#167a7b"}]}
~~~

4. **只在需要的地方测试对齐的起伏。** 需要新的局部图块时，在罗纹样片上用 `{"version":"V","id":"INSTANCE","region":"cap","weave":"rib","repeatMm":32}` 试用 `humanoit_create_garment_maps`。它会在每个 32 mm 图块内生成八条罗纹，即间距 4 mm。也可以使用 `plain` 和 `twill`。该工具会生成 256 px 的周期性法线、粗糙度和局部遮蔽 PNG。可选的 `colorMap` 会与染色相乘。保留已有成果，只有确实要替换时才使用 `replace:true`。一个图块就是一个完整的重复单元。修改 `mapScale`（1000 ÷ 以 mm 计的重复单元）会改变共用该比例的所有通道。检查着色器与贴图之间有没有互相冲突的频率。
5. **原位替换一张贴图。** 对较小的 PNG，用当前 `version`、`id`、`region`、一个可编辑的 `key` 和 `chunk:{offset:0,data,final:true}` 调用 `humanoit_set_garment_map`。使用文件字节的原始 base64，不带路径或 URI 前缀。更大的内容按 49,152 个 base64 字符拆分，以同样的输入按 `nextOffset` 继续，直到最后一块提交。使用 PNG、JPEG 或 WebP，每边最大 512 px，含 URI 前缀在内编码后最多 150 万字符。要移除覆盖设置，用 `clear:true` 代替 chunk。再次检查该版片，并重新检查所有受影响的造型。

### 把私有 PNG 嵌入新的 .garment.json

对于原创服装，下面的 Node 示例用两张已授权、互相对齐的 PNG 图块，生成一个私有导入文件。在私有目录中，以模块模式运行 Node。两张图像覆盖同一块 25 mm 见方的区域。法线使用 OpenGL +Y 切线空间，粗糙度使用感知粗糙度（白色为粗糙），两者均为线性。基础色使用 sRGB。示例使用全新的连衣裙原型。自己制作的裁片，请提供对应的类型、版型和版片覆盖设置。对已有图层，优先使用原位贴图编辑。

~~~js
import {readFileSync, writeFileSync} from 'node:fs'
const png = path => 'data:image/png;base64,' + readFileSync(path).toString('base64')
const maps = [png('normal.png'), png('roughness.png')]
const material = {
  shader:'fineWoven', color:'#167a7b', mapScale:40, rotation:0,
  normalMap:'@map:0', roughnessMap:'@map:1'
}
const item = {
  id:'sample', name:'织纹样片', type:'dress',
  regions:{whole:{fabric:'woven',material}}
}
writeFileSync('sample.garment.json', JSON.stringify({version:1,items:[item],maps}), {flag:'wx',mode:0o600})
~~~

注意，文件**内部**的 PNG 带有 data URI 前缀。把整个文件作为原始 base64 分块，按 `humanoit://wizard` 的说明，用 `format:"garment.json"` 通过 `humanoit_import_garment` 发送。重新打开之后，检查新实例、实际的版片绑定、尺寸、方向和渲染。绝不要把带有现成褶皱的照片当作贴图。褶皱、接触和高光，要随几何和光照变化。

## 仅限资源库开发

- 凡是会影响轮廓或接住光线的体积、翻边、凹槽和附加五金，都要建模。表面细节使用以米为单位的实际版片坐标。标准面料表现不出特有效果时，为该区域增加专门的着色器响应。查看 `src/clothing/night-surface.js`、`shader.js`、`shader-glsl.js` 和 `night/` 中对应的裁片。
- 用同一块小样制作互相对齐的贴图。基础色不要含高光；使用切线空间的 OpenGL 法线、感知粗糙度（白色为粗糙），以及表示**局部环境光遮蔽**的光照图。方向光、投影和大褶皱要保持实时计算。起伏、粗糙度和遮蔽使用线性数据，颜色按 sRGB 解码。在镜像和旋转过的版片上，验证法线的手性。
- 如果用户要求使用 Nano Banana，并授权发送参考图，请在私有制作流程中使用 Humanoit 的本地 Gemini 服务。通过 `services/api-keys.mjs` 中的 `keyStore().status()` 检查是否可用。绝不要把凭据写进提示词、日志、工作区、URL、客户端包或助手消息。只分享一小块已获批准、只含材质的裁切，以及实际尺度。多个助手之间不要重复生成小样。参考裁切、原始输出、中间贴图和验证图，都放在代码目录之外。

单张对齐图集的提示词示例（发给图像模型时请使用英文原文）

> Use this sample to infer a [width in mm] swatch of [material and construction]. Return a square 2×2 atlas with four equal, edge-to-edge, pixel-registered views of the same seamless repeat. Upper left is height, white peaks. Upper right is a tangent-space OpenGL +Y normal map. Lower left is grayscale perceptual roughness, white rough. Lower right is the local ambient-occlusion light map, white exposed. Preserve yarn scale, wear and direction. Omit borders, labels, directional shadows, perspective, broad folds, people, seams and graphics.

大意：根据这块样品，推断一块指定宽度（毫米）、指定材质和结构的小样，返回 2×2 的正方形图集，四格是同一个无缝重复单元的像素级对齐视图。左上为高度（白色为峰），右上为切线空间 OpenGL +Y 法线，左下为感知粗糙度（白色为粗糙），右下为局部环境光遮蔽（白色为外露）。保留纱线尺度、磨损和方向，不要边框、标签、方向性阴影、透视、大褶皱、人物、接缝和图案。

检查每一格。材质错误、混入图案、明显重复的瑕疵或通道错位，都要拒绝。正方形图集使用 ImageMagick 7 和 `node skills/humanoit-clothing/scripts/pack-swatch.mjs /private/input.jpg /private/new.png`。它会找出重叠的周期并柔化边界；生成的方向不一致时，会以周期性高度梯度为准来校正法线。输出的 RG 以 0.5 为中心编码切线斜率，B 以 0.5 为中心编码粗糙度变化，A 为凹处的外露程度。检查 3×3 重复、平光下的色块和实际服装。对齐不好就重做。没有私有资源包时，保留美术人员的贴图覆盖设置和程序化材质。安装任何内容之前，见[资源包交付](packages.md)。

## 在穿着者身上比较材质

1. 把目标放在着装后的编辑器渲染旁边，比例一致。先检查看全身时材质是否正确，再以 1:1 检查同一块区域。比较重复间距、棱与谷的反差、阴影颜色和高光宽度。法线贴图已加载，胸前仍可能显得扁平。如果近看能分辨针脚，稍远就过早消失，请在整套服装的观看距离下，检查比例、过滤和起伏。
2. 固定同一个特写，先用柔和的影棚光，再用移动或掠射主光。例如，用 `{"id":"INSTANCE","version":"V","area":"shoulder","side":"left","angle":"front","lighting":"sweep","size":1024}` 调用 `humanoit_capture_garment_detail`。在同一相机下，比较当前、左侧和右侧掠射光。作为向导证据时，还要提供 `humanoit://wizard` 中的 `wizard` 对象。检查肩部、弯折、裁边、缝线、五金和磨损处。确认贴图确实被采样。在同样的曝光下开关细节，以判断它的贡献。对照目标来评判结果。比素色着色器明显更好，仍可能是错误的面料。
3. 旋转模型，放松姿势，检查全身和 1:1 细节。拒绝塑料感的布料、均匀的光泽、过大的纹理、滑动的贴图、烘进贴图的高光、图块边界、镜像磨损、重复折痕、闪烁、摩尔纹和不自然的锐利接触阴影。再次检查标准场景。针对每个可见问题做具体修正，然后重复。
4. 在每套受影响的造型上，对最终材质应用[视觉验收标准](../SKILL.md#who-can-accept-the-work)。说明哪些贴图处于生效状态。如果私有资源包改变了外观，在声称内置版本质量相同之前，要单独审核内置版本。私有验证图要与已获授权的资源库缩略图分开；如有要求，单独验证导出后的外观。通用的 GLB 材质只能近似表现织物；掠射光泽、染色变化和绒毛要分别比较。
