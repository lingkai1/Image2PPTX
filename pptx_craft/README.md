# pptx_craft

DeepSeek Harness (DSH) bundle for creating 16:9 single-slide visuals (clean modern general style by default via `slide-imagegen`, or Huawei red-white style on request via `hw-style-imagegen`) and converting images or SVGs into native, editable PowerPoint (`.pptx`) slides.

## Features

Invoke `/pptx-craft` (or describe your slide goal in natural language) across four paths:

1. **0-to-1 Editable PPTX** *(requires Volcengine Ark API key)*: Authors a clean visual-first labeled prompt (`slide-imagegen` by default, or `hw-style-imagegen` when Huawei style is explicitly requested), generates a 16:9 PNG via Seedream 5.5 (`pptx_craft_generate_image`), inspects the result, semantically reconstructs a PPTX-ready SVG (`validate_pptx_svg.py --strict`), and converts it to native editable PowerPoint shapes and text boxes (`svg_to_editable_pptx.py`, requiring `skipped 0`).
2. **Slide PNG Only** *(requires Volcengine Ark API key)*: Runs slide prompt authoring (`slide-imagegen` default / `hw-style-imagegen` optional), Seedream 5.5 generation, and visual inspection (maximum 3 calls per slide).
3. **Uploaded Image → Editable PPTX / SVG** *(no API key required)*: Inspects the uploaded screenshot/image, semantically reconstructs a PPTX-ready SVG, validates with `--strict`, and converts to native editable `.pptx`.
4. **Existing SVG → Editable PPTX** *(no API key required)*: Converts the SVG directly to native editable `.pptx` and validates `skipped 0` plus ZIP integrity.

## Channel Configuration (Seedream 5.5)

Open **Plugins → `pptx_craft`** in DSH to select your Volcengine Ark channel:

- **Standard Volcengine Ark API (`ark-standard`)**: `https://ark.cn-beijing.volces.com/api/v3/images/generations` · default model `doubao-seedream-5-5-261028` · credential `ARK_API_KEY`
- **Volcengine Ark Agent Plan (`ark-agent-plan`)**: `https://ark.cn-beijing.volces.com/api/plan/v3/images/generations` · default model `doubao-seedream-5.5` · credential `ARK_AGENT_API_KEY`
- **Custom Compatible Endpoint (`custom`)**: `<customBaseUrl>/images/generations` · custom model ID · credential `PPTX_CRAFT_API_KEY`

API keys are stored exclusively in the DSH credentials service and are never written into plugin config, prompts, or model context. Image-to-SVG/PPTX and SVG-to-PPTX work offline without any API key configured.

## Runtime & Provenance

- **DSH Compatibility**: `>=0.2.2-rc.0 <0.3.0` (Node.js `>=20`).
- **Python Runtime**: Uses `load_workspace_dependencies` when provided by the DSH host, or falls back to system Python `3.10+` with `python-pptx` installed.
- **Bundled Converter**: Includes vendored `ppt_master_native` (MIT License, see `assets/vendor-skills/svg2pptx/vendor/ppt_master_native/LICENSE`).
