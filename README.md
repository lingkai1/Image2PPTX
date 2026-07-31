# OpenAI ImageGen2PPTX

一个基于 AI 的演示文稿生成工作流：使用 OpenAI ImageGen / GPT Image 生成演示视觉素材，并将其转换为精美的 PowerPoint（`.pptx`）演示文稿。

<p align="center">
  <img src="assets/readme/imagegen-sticker.png" height="220" alt="OpenAI ImageGen 视觉生成贴图" />
  <img src="assets/readme/svg-sticker.png" height="220" alt="图片转可编辑 SVG 贴图" />
  <img src="assets/readme/pptx-sticker.png" height="220" alt="SVG 转可编辑 PPTX 贴图" />
</p>

<p align="center"><sub>Generate visuals&nbsp;&nbsp;→&nbsp;&nbsp;Rebuild as editable SVG&nbsp;&nbsp;→&nbsp;&nbsp;Export to native PPTX</sub></p>

本项目将以下完整流程封装为可复用的 Skills：

```text
演示文稿需求
    ↓
OpenAI ImageGen / GPT Image
    ↓
适合演示文稿的图片或语义化 SVG 图表
    ↓
原生可编辑的 PowerPoint PPTX
```

## 项目能力

- 在 Codex 中通过内置 ImageGen 生成演示文稿视觉素材。
- 在其他 Agent 环境中通过 OpenAI Images API 生成图片。
- 使用 `gpt-image-2` 生成演示图形、技术架构图和图片素材。
- 创建 16:9、克制的华为风格企业级演示文稿页面图片。
- 将架构图、流程图等图片重建为语义化 SVG，而不是简单嵌入截图。
- 将 SVG 图表转换为原生 PowerPoint 图形、文本框和连接线。
- 在 SVG 工作流中保留文本、图形和关键视觉元素的 PowerPoint 可编辑性。
- 在转换前验证 SVG 结构，并保留转换追踪文件以便排查问题。

## Skills

| Skill | 用途 |
| --- | --- |
| [`hw-style-imagegen`](skills/hw-style-imagegen/SKILL.md) | 生成 16:9 企业级演示页面图片，适用于架构、流程、对比、基准、战略、路线图、议程、封面和结尾页。 |
| [`openai-compatible-imagegen`](skills/openai-compatible-imagegen/SKILL.md) | 通过 OpenAI-compatible Images API 生成 PNG、WebP 或 JPEG 图片素材。 |
| [`image-to-editable-svg`](skills/image-to-editable-svg/SKILL.md) | 将图片和图表重建为包含可编辑文本和适合原生转换连接线的语义化 SVG。 |
| [`svg2pptx`](skills/svg2pptx/SKILL.md) | 将 SVG 图表转换为原生、可编辑的 PowerPoint（`.pptx`）文件。 |

## 在 Codex 之外使用图片生成

如果你使用 Claude Code 或其他 Agent，请直接调用 `$openai-compatible-imagegen` Skill，并告诉 Agent 你想生成的图片内容、尺寸、风格和输出格式。

例如：

> 使用 `$openai-compatible-imagegen` Skill，生成一张 16:9 的产品架构演示页，主题是[主题]，风格简洁专业，所有文字清晰可读，输出为 PNG 图片。

使用前请确保当前 Agent 已配置可用的 OpenAI API。生成完成后，可以继续调用 `$image-to-editable-svg` 和 `$svg2pptx` Skill，将图片中的结构化图表转换为可编辑的 PowerPoint。

## 典型使用流程

用户通过 Agent 调用 Skill，并描述想要创建的演示文稿。不需要手动操作底层脚本。

### 生成演示文稿视觉素材

让 Agent 调用 `$imagegen` 或 `$hw-style-imagegen` Skill：

> 使用 `$hw-style-imagegen` Skill 创建一页关于[主题]的 16:9 产品架构页。使用 OpenAI ImageGen 生成视觉素材，确保所有标签清晰可读，并将最终图片保存为 PNG。

在非 Codex Agent 中，调用 `$openai-compatible-imagegen` Skill，并通过环境变量提供 OpenAI API 配置：

> 使用 `$openai-compatible-imagegen` Skill，通过 OpenAI Images API 生成一张关于[主题]的演示文稿视觉素材，并将结果保存为高质量的 16:9 PNG 图片。

### 将图片转换为可编辑图表

如果输入是 PNG、JPEG、截图或生成的演示页面图片，并且其中的图表需要保持可编辑，让 Agent 调用 `$image-to-editable-svg` Skill：

> 使用 `$image-to-editable-svg` Skill，将这张图片重建为语义化、可编辑的 SVG。保留原始布局、标签、层级、颜色和箭头方向。不要将原图作为整页位图嵌入 SVG。

该 Skill 会验证 SVG 结构，并使文本、图形和连接线适合后续在 PowerPoint 中编辑。

### 创建可编辑的 PowerPoint

SVG 准备完成后，让 Agent 调用 `$svg2pptx` Skill：

> 使用 `$svg2pptx` Skill，将已验证的 SVG 转换为原生、可编辑的 PowerPoint PPTX。确认文本、图形和连接线仍然可编辑，并返回生成文件的位置。

生成的 PowerPoint 使用原生 DrawingML 对象构建，而不是将整页内容作为一张图片插入。

### 一次请求完成完整流程

也可以让 Agent 按顺序协调多个 Skill：

> 按顺序使用 `$hw-style-imagegen`、`$image-to-editable-svg` 和 `$svg2pptx` Skills。创建一页关于[主题]的精美 16:9 PowerPoint 页面：先使用 OpenAI ImageGen 生成视觉素材，再将其中的结构化图表重建为可编辑 SVG，转换为原生可编辑 PPTX，并检查最终结果的可读性和布局问题。

## 重要区别

图片生成产物通常是栅格图片。直接将 PNG 或 JPEG 插入 PowerPoint 可以获得较好的视觉还原效果，但图片中的元素不能单独编辑。如果需要编辑文本、图形和连接线，应使用语义化 SVG，再通过 `$svg2pptx` Skill 转换为 PPTX。

## 工程结构

```text
skills/
├── hw-style-imagegen/          # 16:9 企业级演示页面图片生成
├── openai-compatible-imagegen/ # OpenAI-compatible 图片生成
├── image-to-editable-svg/      # 图片转语义化 SVG 与结构验证
└── svg2pptx/                   # SVG 转原生可编辑 PPTX
tests/                          # 回归测试
```

## 搜索关键词

`OpenAI ImageGen` · `GPT Image` · `gpt-image-2` · `image generation` · `AI presentation` · `AI PowerPoint` · `image to PPTX` · `image to PowerPoint` · `SVG to PPTX` · `editable PowerPoint` · `presentation generation`

## 许可证与第三方代码来源

本项目原创的 Skills、脚本、文档和配置文件以 [Apache License 2.0](LICENSE) 发布。

需要特别注意：`skills/svg2pptx/vendor/ppt_master_native` 目录包含从 PPT Master 复用的原生 SVG-to-DrawingML 转换能力，并保留其上游 MIT License。该目录中的代码不因本项目采用 Apache License 2.0 而被重新授权为 Apache 2.0；重新分发时必须同时保留其 [`LICENSE`](skills/svg2pptx/vendor/ppt_master_native/LICENSE) 和 [`UPSTREAM.md`](skills/svg2pptx/vendor/ppt_master_native/UPSTREAM.md) 文件。详细说明也见根目录 [`NOTICE`](NOTICE)。
