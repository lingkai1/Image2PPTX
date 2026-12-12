---
name: pptx-craft
description: Create 16:9 presentation slides (PNG, modern clean general style by default, or Huawei red-white style when explicitly requested) and convert slides, uploaded PNG/JPEG/screenshots, or existing SVGs into native editable PowerPoint (.pptx) files. Use when the user asks to generate a slide or PPTX from copy (从零做一页 PPT/洞察页/架构图/效果图，默认通用现代风，指定“华为风格”时切华为风), convert an uploaded screenshot or image into SVG or editable PPTX (图片/截图转 SVG 或可编辑 PPT), or convert an existing SVG into native editable PowerPoint shapes (SVG 转可编辑 PPTX).
---

# PPTX Craft

Orchestrator for single-slide visual generation and native editable PowerPoint (`.pptx`) conversion in DeepSeek Harness (DSH). Delegate each stage to the bundled sub-skills via the `skill` tool—do not re-invent their rules.

## Workflow Routing

| Path | User Request | Sub-skill Chain | Ark Key Needed |
|---|---|---|---|
| **A** | 0-to-1 editable `.pptx` from copy/requirements | `slide-imagegen` *(default)* or `hw-style-imagegen` *(only if Huawei style requested)* → `pptx-ready-svg` → `svg2pptx` | Yes |
| **B** | 0-to-1 slide `.png` only | `slide-imagegen` *(default)* or `hw-style-imagegen` *(only if Huawei style requested)* | Yes |
| **C** | Uploaded PNG/JPEG/screenshot → `.svg` or `.pptx` | `pptx-ready-svg` → (if `.pptx`) `svg2pptx` | **No** |
| **D** | Existing `.svg` → editable `.pptx` | `svg2pptx` (load `pptx-ready-svg` only if repair is needed) | **No** |

- **Style routing rule:** Always default to `slide-imagegen` (clean modern non-Huawei visual language). Route to `hw-style-imagegen` **only** when the user explicitly requests Huawei style ("华为风格" / Huawei red-white).
- **Image revisions:** Load the matching imagegen sub-skill (`slide-imagegen` by default; `hw-style-imagegen` for Huawei-style slides) and pass the prior image as `referenceImagePath` to `pptx_craft_generate_image`, then continue to `pptx-ready-svg` / `svg2pptx` if `.svg`/`.pptx` was requested.
- **Ambiguous target:** If the user provides only copy or an image without naming `.png`, `.svg`, or `.pptx`, ask **once** to confirm (default for "做一页 PPT" / "make a slide": native editable `.pptx`).
- **Never degrade to raster PPTX:** When editable `.pptx` is requested, never insert a full-slide PNG/SVG image; every slide must pass `svg2pptx` with `skipped 0`.

## DSH Host Conventions

1. **Vision pre-check:** Paths A, B, and C require `read_image` (or native visual input). Verify vision capability before calling `pptx_craft_generate_image`.
2. **Python runtime:** Before running any sub-skill `.py` script, call `load_workspace_dependencies` if available and use its bundled Python path; otherwise use system Python 3.10+ and verify `import pptx` before `svg2pptx`. Always quote paths (`"<python>" "<script>"`). Never run `pip install` automatically.
3. **Workspace isolation & reuse:** Keep intermediate files (`prompt.txt`, optional `slide.json` for `hw-style-imagegen`, `attempt-1.png`, `slide.svg`) under `.pptx-craft-work/<task-id>/` and write only the requested final file to the user-specified path or workspace root (keep `.pptx.trace.json` beside `.pptx`). Reuse already-verified PNG/SVG artifacts on downstream retries—never re-call `pptx_craft_generate_image` once a PNG passes inspection.
4. **High-risk PPTX visual review:** For dense CJK copy, multi-line text boxes, or complex elbow connectors, if the built-in `office` skill is available, load `office` and call `document_render` on the `.pptx` to check wrapping/clipping; otherwise explicitly note that structural checks (`skipped 0` + ZIP) passed without rendered visual inspection.
5. **Key & error handling:** Never print, log, or embed API keys. Never fall back to drawing a substitute PNG locally via Python/Pillow/HTML/Canvas when `pptx_craft_generate_image` fails.
   - `MISSING_API_KEY`: Preserve `prompt.txt`, direct the user to **Plugins → `pptx_craft`** to pick a Volcengine Ark channel and save their key, then reuse `prompt.txt` when they reply **"继续"**.
   - `400`/`401`/`403`/`404` or `INVALID_CONFIG` (including expired subscription / invalid model): Stop immediately, report the exact error, and ask the user to verify channel, subscription, and model/endpoint ID in **Plugins → `pptx_craft`**; never silently switch channels or hand-render locally.
   - Timeout (300s) or cancellation: Stop without auto-retrying (avoid duplicate billing).
