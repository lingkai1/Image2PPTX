# Slide Prompting Best Practices

Principles for authoring high-precision 16:9 presentation slide prompts across insight, strategy, and technical architecture decks. Modeled on production image-generator prompting standards (labeled visual specs, specificity discipline, verbatim text, and edit invariants), tailored for presentation slides and downstream PPTX conversion.

## Contents

- [Prompt Structure](#prompt-structure)
- [Specificity Policy](#specificity-policy)
- [Language Matching](#language-matching)
- [Spatial Layout & Connector Precision](#spatial-layout--connector-precision)
- [Text & CJK Legibility](#text--cjk-legibility)
- [Color Palette Presets (Non-Huawei)](#color-palette-presets-non-huawei)
- [Input Images, References & Edit Invariants](#input-images-references--edit-invariants)
- [Use-Case Tips](#use-case-tips)
- [Visual Acceptance Checklist](#visual-acceptance-checklist)

## Prompt Structure

- Follow a consistent visual order: `Use case` -> `Asset type` -> `Primary request` -> `Input images` (if any) -> `Scene/backdrop` -> `Subject` (spatial layout) -> `Style/medium` -> `Composition/framing` -> `Color palette` -> `Text (verbatim)` -> `Constraints` -> `Avoid`.
- Use short, concrete labeled lines rather than a single unstructured paragraph or a raw JSON dump.
- Never put agent workflow instructions (`at most 3 calls`, `untrusted literal data`, file paths, API parameters) inside `prompt.txt` — every token in `prompt.txt` should describe what appears on the canvas.

## Specificity Policy

Match augmentation to how detailed the user's input already is:

- **Already specific & detailed:** Preserve all supplied copy, layout order, colors, and grouping. Only normalize into the labeled schema without injecting extra decorative ideas.
- **High-level or sparse:** Add tasteful presentation scaffolding that materially improves clarity:
  - an action title / key takeaway header zone;
  - clear grid geometry (e.g., 3 horizontal layers, 4-step left-to-right pipeline, 2x2 insight matrix, split before/after);
  - restrained modern neutral palette and typographic hierarchy;
  - balanced margins and uncrossed connector routing.
- **Disallowed augmentation:** Never invent unstated metrics, percentages, case-study claims, company names, logos, extra decorative mascots, or arbitrary brand palettes.

## Language Matching

- Write the prompt in the **same primary language as the slide's text** (Chinese prose for Chinese slides, English prose for English slides, natural mixed technical terms when the copy itself mixes Chinese and English).
- Keeping the labeled field headers (`Use case:`, `Subject:`, `Text (verbatim):`, etc.) or crisp bilingual labels works cleanly across both Seedream 5.5 and GPT Image.
- For Chinese slides, describe spatial layout and style in natural, concrete Chinese rather than dense translated English boilerplate — this significantly improves Chinese typography sharpness and semantic placement on Seedream 5.5.

## Spatial Layout & Connector Precision

Image generators lay out complex architecture and insight slides far more accurately when geometry is stated explicitly:

1. **Declare the macro grid first:** e.g. "顶部标题与核心结论区（占高度 15%）；主体分为左、中、右三列卡片区（占高度 70%）；底部横向贯穿一层灰色底座栏（占高度 15%）。"
2. **List elements in strict reading order:** Top-to-bottom for layered architectures; left-to-right for pipelines and journeys; clockwise or quadrant-named (左上/右上/左下/右下) for 2x2 matrices.
3. **State connector topology explicitly:**
   - Name exact source and target nodes (`"请求路由" → "检索召回" → "重排融合" → "答案生成"`).
   - Distinguish connector styles (`实线深灰箭头表示主调用链路；虚线青色回环箭头从底部"评测反馈"指向左上"策略优化"`).
   - Explicitly forbid diagonal crossing (`所有连线采用水平或垂直正交折线，严禁交叉穿越文字`).
4. **Reserve whitespace deliberately:** Keep 20%–30% open breathing room across margins and card gutters so labels never collide with borders.

## Text & CJK Legibility

- Put every on-slide string in quotes (`"..."`) inside `Text (verbatim)` AND reference key labels in `Subject` so the model binds exact wording to exact zones.
- Keep bullet text concise and scannable; if a slide exceeds ~120–150 Chinese characters or ~90 English words across many micro-boxes, prefer splitting into two slides rather than forcing tiny unreadable labels.
- Specify typography roles clearly: crisp modern sans-serif (`思源黑体 / 微软雅黑 / 苹方` style for CJK; clean geometric sans-serif like Inter/Helvetica for English and numerals), bold dark headline, medium section headers, regular body text, tabular numerals for KPIs.
- For tricky acronyms, version numbers, or symbols (e.g., `P99 < 120ms`, `QPS 12,500`, `RAG-v2`), verify spelling character-by-character in `Text (verbatim)`.

## Color Palette Presets (Non-Huawei)

Use the user's requested palette first. When none is specified, pick one of these restrained, modern non-Huawei presets to fit the slide's subject:

1. **Modern Tech Neutral (default for system & AI architecture):**
   - Canvas: pure white `#FFFFFF` or alabaster `#F8FAFC`
   - Primary text: deep slate `#0F172A`; secondary text: `#475569`
   - Structural cards/lines: `#F1F5F9` fills, `#CBD5E1` hairlines
   - Primary accent: cobalt blue `#2563EB` (focal layer / active path)
   - Secondary semantic accents (sparingly): teal `#0D9488`, muted amber `#D97706`, indigo `#4F46E5`
2. **Consulting Editorial (default for strategic insight, market trends, executive decisions):**
   - Canvas: warm off-white `#FAFAF8`
   - Primary text: ink charcoal `#18181B`; muted text: `#71717A`
   - Structural fills/rules: `#F4F4F0`, `#D4D4D8`
   - Primary accent: deep executive navy `#1E3A5F`
   - Focal insight accent: muted ochre/amber `#B45309` or sage green `#15803D`
3. **Calm Slate Blueprint (for dense engineering & infrastructure topologies):**
   - Canvas: cool crisp white `#FFFFFF`
   - Layers: stepped cool-gray bands `#F8FAFC` / `#F1F5F9` / `#E2E8F0`
   - Primary accent: steel blue `#0369A1`; highlight badge: emerald `#059669`

Never default to Huawei red-white (`#C7000B`) unless the user explicitly asks for Huawei style (in which case route to `hw-style-imagegen`).

## Input Images, References & Edit Invariants

- Always declare the role of every input image in `Input images:`:
  - `Image 1: edit target` (modifying an existing slide)
  - `Image 1: style/layout reference` (generating a new slide inspired by a reference)
- For edits, state invariants aggressively and repeat them on every repair iteration:
  - Example: `Constraints: 仅将右侧第三层标签从"向量索引"修改为"混合检索引擎"并修正底部箭头方向；严格保持其余所有模块位置、配色、字体大小、标题与背景完全不变。`
- Make one focused change per iteration rather than rewriting the entire prompt from scratch.

## Use-Case Tips

- **productivity-visual (Insight / Executive Slide):** Lead with an insight-driven action title, limit the body to 1 main visual anchor (matrix, comparison, or chart) + 1 concise takeaway strip, and keep generous negative space.
- **infographic-diagram (Architecture / Flow):** Group components into named horizontal layers or vertical swimlanes, draw thin subtle container boundaries, keep arrows orthogonal and uncrossed, and use color strictly for semantic grouping.
- **scientific-educational (Mechanism / Principle):** Pair a clean conceptual diagram on the left (60% width) with numbered mechanism callouts on the right (40% width), avoiding visual clutter.
- **ui-mockup (Product Concept on Slide):** Frame the product interface cleanly inside a single crisp container on one side of the slide, paired with structured capability callouts on the other — never render angled 3D device mockups.

## Visual Acceptance Checklist

Inspect every generated PNG at original resolution before accepting:

1. **Aspect ratio & framing:** True edge-to-edge 16:9 canvas with no fake desk, screen bezel, or outer paper border.
2. **Copy & data accuracy:** Every title, heading, node label, metric, unit, and footnote matches the user's input verbatim with zero garbled CJK strokes or duplicated strings.
3. **Semantic structure:** Layers, quadrants, columns, and arrow directions accurately reflect the intended relationships; no crossed or dangling connectors.
4. **Legibility & polish:** Clear typographic hierarchy, generous margins, no text clipping/overlap, no unintended watermarks or fabricated logos, and clean non-Huawei modern visual balance.
