---
name: slide-imagegen
description: "Use when generating or revising general-purpose 16:9 presentation slide images (architecture diagrams, strategic insight slides, workflows, comparisons, benchmarks, roadmaps, or executive frameworks) in a clean modern non-Huawei visual style. Do not use when the user explicitly requests Huawei red-white styling (use hw-style-imagegen instead) or asks to directly edit an existing SVG/PPTX without generating a new bitmap."
---

# General Slide Image Generation (`slide-imagegen`)

Generate or revise one polished, presentation-native 16:9 slide bitmap per call using structured, visual-first prompting modeled on production image-generation standards.

## Runtime Dispatch

Determine the host runtime before generating:

- **Codex:** Follow the built-in `imagegen` skill and call its built-in `image_gen` tool by default.
- **Claude Code or other OpenAI-compatible hosts:** Use the sibling `openai-compatible-imagegen` skill (`OPENAI_BASE_URL` / `OPENAI_API_KEY`). Never write credentials into prompts, files, logs, or responses.
- **DSH (`pptx_craft`):** Follow the host override above (`pptx_craft_generate_image`).

## Core Principle

Write the final prompt directly as a clean, visual **labeled specification** (`prompt.txt`) — never wrap copy in a raw JSON blob, never include agent workflow chatter (such as retry counts or "untrusted literal data" warnings), and never hardcode Huawei red-white styling.

## Decision Tree

1. **Intent — Generate vs. Edit:**
   - **Generate:** No input image, OR input images are provided strictly as style/layout references.
   - **Edit:** User wants to modify an existing slide image while keeping the rest intact.
2. **Style Direction:**
   - If the user specifies a palette, theme, or visual reference, follow it faithfully.
   - If no style is specified, default to a restrained **modern neutral enterprise style** (clean white/alabaster canvas, deep slate typography, thin structural lines, one crisp primary accent such as cobalt/deep navy, plus at most one or two muted semantic accents).
3. **Specificity Policy:**
   - **Detailed input:** Preserve every supplied fact, layout cue, color, and label verbatim; normalize into the labeled prompt schema without adding unsolicited creative flourishes.
   - **High-level / sparse input:** Add tasteful structural augmentation (clear slide pattern, explicit spatial zones, connector directions, generous whitespace, visual hierarchy), but **never** invent unverified numbers, brand names, logos, or narrative claims.

## Prompt Authoring Schema

Write UTF-8 `prompt.txt` using the labeled structure below. Include only lines that add clarity; match the prompt language to the slide's primary copy (for Chinese slides, write spatial/style descriptions in clear Chinese and keep exact on-slide strings quoted):

```text
Use case: <productivity-visual | infographic-diagram | scientific-educational | ui-mockup | precise-object-edit | text-localization | style-transfer>
Asset type: 16:9 presentation slide image (<role: e.g. system architecture / strategic insight / workflow / comparison / benchmark>)
Primary request: <one clear sentence summarizing the slide's core message and title>
Input images: <Image 1: edit target / style reference> (include only when passing an input image)
Scene/backdrop: <edge-to-edge clean light canvas or requested theme background, generous outer margins>
Subject: <explicit spatial layout in reading order (top-to-bottom or left-to-right): header zone, grouped modules/layers/columns, explicit connector directions (A -> B, dashed vs solid), charts/metrics, and bottom takeaway bar if applicable>
Style/medium: <clean modern presentation slide; flat vector-like business graphics; crisp sans-serif typography; thin structural hairlines; high legibility>
Composition/framing: 16:9 landscape full-bleed slide (2048x1152), aligned presentation grid, clear visual hierarchy, balanced whitespace, uncrossed connectors
Color palette: <requested palette OR restrained modern neutral palette with explicit hex/color roles>
Text (verbatim): "<exact title>", "<exact subtitle/insight>", "<exact module headings, labels, metrics, and footnotes>"
Constraints: render every verbatim string accurately with no missing, duplicated, or garbled characters; preserve exact numbers, units, grouping, and arrow directions; keep text large and scannable; (for edits: change only <X>; keep <Y> unchanged)
Avoid: watermarks, fabricated brand logos, 3D glossy icons, glassmorphism, neon glow, slide-on-desk mockups, fake browser frames, stock-photo collages, decorative clutter, pseudo-text, cropped labels, crossed connectors
```

For detailed prompting rules (spatial layout, connector phrasing, CJK text legibility, palette presets, and edit invariants), read [references/prompting.md](references/prompting.md). For copy/paste prompt recipes across insight and architecture slides, read [references/sample-prompts.md](references/sample-prompts.md).

## Workflow

1. **Inspect inputs:** Read all user copy, data, metrics, and any reference or edit target images at original resolution. Ask for missing blocking facts instead of inventing them.
2. **Choose layout & visual structure:** Select the clearest single-slide pattern for the message (layered architecture, multi-stage pipeline, strategic insight framework / 2x2 / before-after, comparison matrix, or chart + insight rail). Keep one dominant message per slide.
3. **Draft `prompt.txt`:** Author the clean labeled visual spec directly to UTF-8 `prompt.txt`. Quote every required string verbatim and explicitly state spatial placement and connector directions.
4. **Generate one slide per call:** Invoke the active runtime's image-generation tool (default `2048x1152`, 16:9 PNG). For edits, attach the prior image and explicitly repeat invariants (`change only X; keep Y unchanged`).
5. **Inspect at original resolution:** Visually verify the generated PNG before delivering.
   - **Blocking failures (must repair):** missing, garbled, or altered text/numbers; wrong arrow direction or hierarchy; cropped or overlapping labels; fabricated logos or watermarks; non-16:9 framing or fake laptop/desk border; unreadable tiny copy.
   - **Repair discipline:** Issue a single targeted edit/regeneration focusing on the concrete defect. Repeat critical invariants every iteration.
6. **Attempt cap:** Use at most **3 calls per slide** (1 initial + 2 targeted repairs). If the 3rd attempt still fails due to density, stop and recommend splitting the slide rather than shrinking fonts.

## Non-Negotiable Rules

- **Edge-to-edge 16:9 slide canvas:** Never render a tilted slide mockup, projector screen, laptop bezel, or outer frame.
- **Exact copy fidelity:** Never translate, paraphrase, autocorrect, or invent metrics, entity names, or citations unless explicitly requested.
- **No accidental brand lock-in:** Do not default to Huawei red-white branding or fabricate any company logo/wordmark.
- **Presentation-native geometry:** Favor aligned grids, crisp flat shapes, clear typographic hierarchy, and uncrossed connectors so the slide both reads cleanly on its own and converts cleanly to editable PPTX downstream.
