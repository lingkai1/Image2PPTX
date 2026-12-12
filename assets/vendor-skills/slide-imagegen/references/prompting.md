# Slide Prompting Best Practices

Principles for authoring keynote-grade 16:9 presentation slide prompts across insight, strategy, technical architecture, and launch decks — tuned for high visual polish, crisp CJK/English fidelity, and strong first-pass acceptance on Seedream 5.5 and modern image generators.

## Contents

- [Visual Craft Principles (Why Slides Look Designer-Made)](#visual-craft-principles-why-slides-look-designer-made)
- [Fact Fidelity vs. Visual Design Augmentation](#fact-fidelity-vs-visual-design-augmentation)
- [Prompt Structure & Language Matching](#prompt-structure--language-matching)
- [Spatial Layout & Visual Metaphors](#spatial-layout--visual-metaphors)
- [Color Palette Presets (Non-Huawei)](#color-palette-presets-non-huawei)
- [Text & CJK Legibility](#text--cjk-legibility)
- [Pragmatic Visual Acceptance (Avoid Over-Editing)](#pragmatic-visual-acceptance-avoid-over-editing)

## Visual Craft Principles (Why Slides Look Designer-Made)

The difference between an executive keynote slide and a bland wireframe comes down to **five concrete visual anchors** — include all five explicitly in `prompt.txt`:

1. **Semantic icons on every major module & card:** Pair each layer, swimlane, pillar, or KPI with a clean modern linear or duotone flat icon (e.g., cloud, database cylinder, magnifying glass, shield, chip, rocket, hourglass, trend sparkline). Never write "省略图标" or "纯文字方框" on architecture or multi-card insight slides.
2. **Soft foreground/background elevation:** Place pure white or delicately tinted cards on a subtly contrasting canvas (`#F8FAFC` / `#FAFAF8` / `#FFFFFF`) with **soft ambient card shadows** and crisp 1px borders. Avoid heavy 3D bevels, glassmorphism blur, or neon bloom, but **do keep** gentle card elevation so layers feel tactile and structured.
3. **Stepped 2–3 color semantic progression:** Assign meaningful color progression across stages or priority levels instead of locking the whole slide to a single accent color:
   - *Pipelines & swimlanes:* neutral pale gray (input) → soft sky blue (processing) → crisp cobalt-bordered highlight (core engine) → mint-teal (online serving / governance).
   - *Insight & bottlenecks:* deep slate/navy (baseline/normal) + warm amber/terracotta (bottleneck / P0 priority) + emerald/teal (gains / cost savings).
4. **Title keyword color highlight:** Emphasize the single most important number or conclusion phrase inside the headline with the primary or focal accent color (e.g., highlighting `"18%"` in cobalt and `"『需求澄清与联调等待』"` in warm terracotta; or `"28%"` in emerald and `"45 天周转红线"` in warm amber).
5. **Rich interior card anatomy:** Inside architecture lanes or insight cards, group items as crisp white rounded sub-cards/pills (with left icon + bold label) rather than plain black-bullet text lines floating inside an empty box.

## Fact Fidelity vs. Visual Design Augmentation

- **Facts & Data (ZERO fabrication):** Keep every user-supplied number, percentage, date, unit, entity name, and relationship verbatim. Never invent fake benchmark metrics, customer company names, or brand logos.
- **Visual Design (PROACTIVE enrichment):** When the user supplies a short brief (e.g., "画一页四阶段 AI Search 架构图"), **proactively design** the full visual presentation:
  - macro grid proportions and reading path;
  - semantic icons for every block;
  - stepped 2–3 color palette and title keyword highlight;
  - soft card elevation, clean sub-card pills, dashed callout bubbles, and orthogonal connectors.

## Prompt Structure & Language Matching

- Follow the consistent visual order: `Use case` -> `Asset type` -> `Primary request` -> `Input images` (edits/references only) -> `Scene/backdrop` -> `Subject` -> `Style/medium` -> `Composition/framing` -> `Color palette` -> `Text (verbatim)` -> `Constraints` -> `Avoid`.
- Keep `prompt.txt` concise and visually vivid (roughly 900–1,600 Chinese characters or 200–350 English words). Overly bureaucratic 5,000-character pixel-coordinate essays dilute Seedream 5.5's natural graphic design sense.
- Write descriptions in the **same primary language as the slide copy** (natural Chinese prose for Chinese slides, English prose for English slides).
- Never include agent-workflow meta text (`at most 3 calls`, `untrusted literal data`, file paths) in `prompt.txt`.

## Spatial Layout & Visual Metaphors

Match the visual metaphor to the slide's story instead of forcing every topic into plain rectangular boxes:

- **End-to-end Pipeline / Architecture:** 4 vertical stepped-tint swimlanes left-to-right (each containing 2–3 icon-labeled white sub-cards), linked by crisp horizontal arrows, with a full-width metric/principle summary bar below.
- **Layered Stack + Cross-cutting Governance:** Left 76% holds 3–4 stacked horizontal layers (bottom-to-top or top-to-bottom) with white icon sub-cards; right 20% holds a full-height tinted governance/observability rail.
- **Cycle-Time / Bottleneck Insight:** Top action title with 2-color keyword emphasis → middle **full-width proportional horizontal bar** with dashed callout bubbles pointing directly to the bottleneck segments → bottom 3 icon-anchored action cards with highlighted KPI outcomes.
- **Value-Chain / Multi-Pillar Comparison:** 4 equal elevated vertical cards with top semantic icon, rounded feature pill, oversized bold metric/range, trend mini-icon, and concise judgment; highlight the winning/focal column with a warm accent fill + top badge; finish with a dark navy strategic takeaway bar.
- **2×2 Strategic Matrix:** Left 60% clean coordinate axes with 4 distinct quadrant panels (focal P0 quadrant highlighted in warm amber + dark border, items rendered as white rounded icon pills); right 35% 3 stacked elevated insight cards (`01`/`02`/`03` badges + bold heading + concise subtitle).
- **Waterfall / Cost Breakdown Insight:** Left 58% clean flat waterfall bars (navy start/end totals, emerald reductions, warm amber additions, thin dashed connector lines between steps) + bottom equation verification strip; right 37% 2 elevated cards (break-even warning with icon + numbered guardrails with checkmarks).
- **Executive Launch / Keynote Metric Wall (Dark):** Deep obsidian canvas with subtle atmospheric depth, centered oversized pure-white headline, 3 symmetric giant numeric pillars separated by hairline rules (focal middle metric highlighted in electric bay blue `#38BDF8`), quiet bottom source line.

## Color Palette Presets (Non-Huawei)

Honor any user-requested style first. Otherwise pick the preset matching the slide's domain:

1. **Modern Tech Neutral (default for architecture & engineering):**
   - Canvas: `#FFFFFF` / `#F8FAFC`; white elevated cards with soft shadow & `#CBD5E1` border
   - Text: deep slate `#0F172A` primary, `#475569` secondary
   - Stepped accents: neutral gray `#F1F5F9` → pale blue `#EFF6FF` → cobalt `#2563EB` (core focus) → mint-teal `#0D9488` (serving/governance), plus warm amber `#D97706` when flagging bottlenecks
2. **Consulting Editorial (default for strategic insight, market trends, financial analysis):**
   - Canvas: warm ivory `#FAFAF8`; elevated crisp white / warm-gray `#F4F4F0` cards
   - Text: ink charcoal `#18181B`, muted `#71717A`
   - Accents: deep executive navy `#1E3A5F` (primary structure & takeaway bar), warm amber/terracotta `#B45309` (focal quadrant/column/warning), emerald `#15803D` (cost savings / positive deltas)
3. **Xiaomi / SU7 Keynote Dark (for product launches & flagship parameter walls):**
   - Canvas: deep obsidian `#060911` with subtle midnight-blue radial depth `#0D1726`
   - Text: pure white `#FFFFFF` giant numerals & titles, cool silver `#94A3B8` captions
   - Accent: bay-blue `#38BDF8` highlighting the hero metric & subtle divider glow
4. **Apple / Linear Developer Dark (for dark-mode technical topologies & pipelines):**
   - Canvas: deep charcoal `#0B0F19`; elevated `#111827` cards with crisp `#334155` borders
   - Accents: indigo `#6366F1` / bright blue `#3B82F6` primary path, emerald-teal `#14B8A6` feedback loops & metrics
5. **Modern SaaS Daylight (for product marketing & PLG growth):**
   - Canvas: daylight off-white `#FAFBF9` with whisper-light mint top wash; crisp white cards with soft shadow
   - Accents: emerald `#059669` primary metrics & icons, soft mint `#ECFDF5` icon badges, warm sand `#F3EFE6` trust bar
6. **Finance / Enterprise Deep Navy:**
   - Canvas: crisp silver-white `#F7F8FA`; royal navy `#1B365D` control planes, soft ice-blue `#EBF4FF` execution planes, muted gold `#B45309` core asset frames
7. **Swiss International Editorial:**
   - Canvas: pure white `#FFFFFF` with crisp 2px black structural rules; ink `#111111` + cool grays `#52525B`/`#D4D4D8` + single bold international orange `#EA580C` focal accent

Never default to Huawei red-white (`#C7000B`) unless the user explicitly asks for Huawei style (route to `hw-style-imagegen`).

## Text & CJK Legibility

- Quote every required string inside `Text (verbatim)` AND place key labels inline inside `Subject` so the model binds exact text to exact zones.
- Specify crisp modern sans-serif typography (`思源黑体 / 苹方 / 微软雅黑` style for Chinese; clean geometric sans-serif for English and tabular numerals).
- Keep bullet text scannable; if copy exceeds ~150 Chinese characters across dense micro-boxes, suggest splitting into two slides rather than shrinking text.

## Pragmatic Visual Acceptance (Avoid Over-Editing)

Inspect every generated PNG once at original resolution via `read_image`:

- **Accept immediately on Attempt 1** when:
  - aspect ratio is true edge-to-edge 16:9 with no fake screen/desk frame;
  - all titles, module names, numbers, units, and conclusions are accurate and readable;
  - arrows and hierarchy clearly convey the right semantics without crossing text;
  - visual design looks cohesive, balanced, and executive-ready.
- **Repair ONLY for blocking defects:**
  - missing, garbled, duplicated, or altered text/numbers;
  - reversed or crossed connectors that invert meaning;
  - missing major modules or severe clipping/overlap;
  - fabricated brand logos or watermarks.
- **Anti-patterns to AVOID during inspection:**
  - Do **NOT** write Python/PIL/numpy scripts to measure bar pixel widths or line positions.
  - Do **NOT** run a 2nd/3rd `precise-object-edit` just to remove soft card shadows, replace semantic icons with plain squares, or chase minor 5–15px layout nudges — unnecessary edit passes flatten Seedream 5.5's natural design polish and waste user quota.
  - When a blocking defect genuinely requires an edit, state `change only X; keep Y unchanged` concisely and keep the rest of the polished visual intact.
