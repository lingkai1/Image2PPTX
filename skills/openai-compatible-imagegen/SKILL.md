---
name: openai-compatible-imagegen
description: Generate raster images through an OpenAI-compatible Images API. Use when the user asks to create a PNG/WebP/JPEG with a custom OpenAI-compatible provider, API base URL, or GPT Image model, including technical diagrams, presentation visuals, illustrations, and image assets.
---

# OpenAI-Compatible Image Generation

Use the bundled CLI for every generation. It saves the decoded image locally and supports OpenAI-compatible `/v1/images/generations` providers.

## Credentials

Read credentials only from environment variables. Never place API keys in prompts, source files, shell history, logs, or final responses.

```bash
export OPENAI_BASE_URL="https://provider.example/v1"
export OPENAI_API_KEY="..."
```

Set `OPENAI_BASE_URL` to the complete API version root, usually ending in `/v1`. Use `--base-url` only for a non-secret endpoint override.

## Generate

Write detailed prompts to a UTF-8 file when they contain structured labels or technical copy. Use `gpt-image-2` and PNG/high quality for text-heavy diagrams unless the provider documents another supported model.

```bash
python3 "/Users/lingkai/Desktop/project/lingkai_skills/skills/openai-compatible-imagegen/scripts/generate_image.py" \
  --prompt-file /absolute/path/prompt.txt \
  --out /absolute/path/output.png \
  --model gpt-image-2 \
  --size 2048x1152 \
  --quality high
```

Use `--dry-run` first only when validating configuration; it does not contact the provider. Do not invoke repeated generation requests for the same asset unless the prior request failed or has a concrete defect.

## Diagram Prompts

For architecture diagrams, state all of the following:

- intended raster output and aspect ratio;
- exact labels in quotes;
- components and their order;
- connector direction and required relationships;
- palette, layout, and text-legibility constraints;
- explicit exclusions such as watermarks, logos, cropped text, pseudo-text, and crossed connectors.

Inspect the output at original resolution. Check aspect ratio, all required labels, arrow directions, and semantic relationships before delivering it. For a repair, use the generated image as the edit target only when the provider supports `/v1/images/edits`; otherwise issue one new generation with a focused correction prompt.

## Failure Handling

- Treat a response with no `b64_json` or `url` as a provider compatibility failure.
- Allow image requests to run for several minutes; do not assume a short terminal timeout means the provider failed.
- Do not silently change models. Verify the provider's model list when a model request fails.
- Report only the output path, model, provider host, and actionable error. Never echo credentials.
