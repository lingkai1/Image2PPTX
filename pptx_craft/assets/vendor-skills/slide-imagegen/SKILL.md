---
name: slide-imagegen
description: "Use when generating or revising general-purpose 16:9 presentation slide images (architecture diagrams, strategic insight slides, workflows, comparisons, benchmarks, roadmaps, or executive frameworks) in a polished modern non-Huawei visual style. Do not use when the user explicitly requests Huawei red-white styling (use hw-style-imagegen instead) or asks to directly edit an existing SVG/PPTX without generating a new bitmap."
---

# General Slide Image Generation (`slide-imagegen`)

Generate or revise one keynote-grade, presentation-native 16:9 slide bitmap per call using structured, visual-first prompting modeled on production image-generation standards.

## Runtime Dispatch

Determine the host runtime before generating:

- **Codex:** Follow the built-in `imagegen` skill and call its built-in `image_gen` tool by default.
- **Claude Code or other OpenAI-compatible hosts:** Use the sibling `openai-compatible-imagegen` skill (`OPENAI_BASE_URL` / `OPENAI_API_KEY`). Never write credentials into prompts, files, logs, or responses.
- **DSH (`pptx_craft`):** Follow the host override above (`pptx_craft_generate_image`).

## Core Principle

Write the final prompt directly as a clean, visual **labeled specification** (`prompt.txt`) — never wrap copy in a raw JSON blob, never include agent workflow chatter, and never default to Huawei red-white styling. Aim for **executive designer-finished slide quality** (modern Keynote / McKinsey / Stripe / Xiaomi launch deck polish), never bare monochrome wireframes.

## Fact Fidelity vs. Visual Craft

Separate these two rules cleanly:

1. **Facts & Copy (STRICT):** Preserve every user-supplied number, metric, unit, entity name, grouping, and relationship verbatim. Never invent unstated metrics, case claims, or company logos.
2. **Visual Design (PROACTIVE):** Even when the user gives a brief or sparse prompt, **proactively author full designer-level visual richness**:
   - **Semantic icons:** Assign a unified modern line or duotone flat icon to every major layer, swimlane, card, or KPI block (e.g., cloud, database, magnifying glass, shield, chip, trend arrow) — never omit icons into bare text rectangles.
   - **Foreground/background elevation:** Pair a clean subtle canvas with crisp white or tinted cards carrying **soft ambient drop shadows** and thin borders so hierarchy pops naturally (avoid cheap 3D bevels, glassmorphism, or neon bloom, but **keep** refined card elevation).
   - **Multi-stop semantic color progression (2–3 harmonious accents):** Use stepped color tones across lanes/layers/states (e.g., pale gray input → soft blue processing → cobalt-accented core → mint-teal output; warm amber/terracotta for bottlenecks or P0 priority) rather than collapsing the entire slide into one flat color.
   - **Focal typography:** Highlight the key metric or main insight phrase inside the headline using the primary/secondary accent color; render KPI numbers oversized and bold with subtle trend/status indicators.
   - **Structured visual metaphors:** Choose the strongest visual layout for the story (horizontal proportional bar with dashed callout bubbles, 4-column icon value cards, floating range/waterfall chart, 2×2 pill-card matrix, or symmetrical dark keynote metric wall) rather than defaulting to plain bullet lists.

## Decision Tree

1. **Intent — Generate vs. Edit:**
   - **Generate:** No input image, OR input images are provided strictly as style/layout references.
   - **Edit:** User wants to modify an existing slide image while keeping the rest intact.
2. **Style Direction:**
   - If the user requests a style (e.g., McKinsey consulting editorial, Xiaomi/SU7 dark keynote, Apple/Linear dark, Swiss editorial, industrial blueprint, modern SaaS daylight, executive finance navy), follow that exact visual language.
   - If no style is specified, default to **Modern Tech Neutral** (crisp white/pale-cool canvas, deep slate typography, soft elevated white cards, semantic duotone/line icons, cobalt `#2563EB` primary accent + teal `#0D9488` / warm amber `#D97706` semantic accents).

## Prompt Authoring Schema

Write UTF-8 `prompt.txt` using the labeled structure below. Match the prompt language to the slide's primary copy (for Chinese slides, describe layout, icons, color progression, and elevation in natural Chinese while quoting all exact on-slide text):

```text
Use case: <productivity-visual | infographic-diagram | scientific-educational | ui-mockup | precise-object-edit | text-localization | style-transfer>
Asset type: 16:9 演示页图片（<具体角色：如四泳道技术架构图 / 战略洞察对比页 / 发布会参数页>）
Primary request: <一句话写清主题、核心信息与整体视觉风格>
Input images: <Image 1: edit target / style reference>（仅传参考图或改图时填写）
Scene/backdrop: <满幅 16:9 干净底版，如纯白/暖浅白/深曜石黑，均匀页边距>
Subject: <按阅读顺序精确描述宏观分区、标题关键词局部着色、每张卡片/泳道内的语义图标 + 子胶囊/子卡片结构、明确的正交箭头方向、气泡标注或图表数据关系，以及底部结论条>
Style/medium: <设计师精修级现代扁平矢量幻灯片；每模块配统一精致现代线性/双色扁平图标；卡片带极轻柔和弥散阴影与细边框建立前后景层次；思源黑体/苹方风格清晰中文 + 几何无衬线粗体数字>
Composition/framing: 16:9 横版满幅幻灯片（2048x1152），严格对齐栅格、饱满但不拥挤的视觉节奏、充足页边距、正交无交叉连线
Color palette: <明确的底色 + 主文字色 + 2–3 个协调语义色阶（分别指明哪一层/哪一类数据用哪种色，以及标题局部高亮色）>
Text (verbatim): "<逐字上屏主标题>", "<副标题>", "<所有模块/节点/胶囊/指标/结论原文>"
Constraints: 逐字准确渲染所有引号内中英文与数字，无缺字错字、无重叠裁切；箭头方向与数值比例语义准确；保持完整满幅 16:9 画面，无电脑或投影外框（改图时写明：仅改 <X>，其余保持不变）
Avoid: 水印、虚构品牌 Logo、廉价 3D 立体特效、玻璃拟态模糊、夸张霓虹光斑、电脑/桌面样机边框、假浏览器窗口、写实照片拼贴、乱码伪文字、交叉连线、无图标的干瘪纯文字线框
```

For detailed design recipes, palette presets, and inspection thresholds, read [references/prompting.md](references/prompting.md). For proven keynote-grade prompt examples across architecture, insight, and marketing slides, read [references/sample-prompts.md](references/sample-prompts.md).

## Workflow

1. **Inspect inputs:** Read all user copy, data, metrics, and any reference or edit target images. Ask for missing blocking facts instead of inventing them.
2. **Design the slide structure:** Pick the strongest presentation-native visual metaphor (swimlanes, layered stack, proportional bar + callout bubbles, 2×2 pill matrix, 4-column icon cards, waterfall/range chart + insight panel, or dark keynote metric wall). Plan semantic icons, 2–3 stepped semantic colors, soft card elevation, and title keyword highlight.
3. **Draft `prompt.txt`:** Author the clean labeled visual spec directly to UTF-8 `prompt.txt` under `.pptx-craft-work/<task-id>/prompt.txt`.
4. **Generate one slide per call:** Invoke the active runtime's image-generation tool (`size: "2048x1152"`).
5. **Pragmatic visual inspection (accept high-craft Attempt 1!):** Inspect the generated PNG once at original resolution via `read_image`.
   - **Blocking failures (MUST repair):** missing, garbled, duplicated, or wrong text/numbers; reversed or crossed arrows; missing core sections; severe clipping/overlap that breaks readability; fabricated brand logos or watermarks; non-16:9 framing or fake laptop/desk border.
   - **Non-blocking polish (DO NOT over-edit!):** Accept the image immediately when all text, structure, and visual polish look great. **Never** run Python/PIL pixel-measurement scripts on bar widths/line positions, and **never** trigger a second generation just to strip soft card shadows, downgrade icons into plain squares, or chase 10px spacing nudges — unnecessary `precise-object-edit` passes degrade natural visual polish and waste quota.
6. **Attempt cap:** Use at most **3 calls per slide** (1 initial + 2 targeted repairs for blocking defects only).

## Non-Negotiable Rules

- **Edge-to-edge 16:9 slide canvas:** Never render a tilted slide mockup, projector screen, laptop bezel, or outer frame.
- **Exact copy fidelity:** Never alter user-supplied numbers, units, or entity names.
- **No accidental brand lock-in:** Do not default to Huawei red-white branding or fabricate any company logo/wordmark.
- **Designer-finished polish, never bare wireframes:** Every slide must have intentional visual hierarchy, semantic icons (unless a pure typographic closing quote slide), refined foreground/background elevation, and clear semantic color contrast.
