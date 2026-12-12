---
name: hw-style-imagegen
description: Generate or revise 16:9 Huawei-style enterprise presentation page images for product architecture, solution, workflow, comparison, benchmark, strategy, roadmap, agenda, cover, and closing slides that need a restrained Huawei red-white visual language. In Codex, use the imagegen skill; in Claude Code or other non-Codex hosts, use the sibling openai-compatible-imagegen skill. Output is a bitmap slide image, not an editable PPTX.
---

# Huawei-style slide images

Create one polished 16:9 presentation page image per generation call.

## Runtime Dispatch

Determine the host before generating.

- **Codex:** Read and follow the `imagegen` skill. Use its built-in `image_gen` tool by default. If that tool is unavailable, follow its fallback and consent rules; do not silently switch to a provider CLI.
- **Claude Code or another non-Codex host:** Read and use the `openai-compatible-imagegen` skill. Read the provider only from `OPENAI_BASE_URL` and the key only from `OPENAI_API_KEY`. Never place either value in a prompt, skill file, command history, log, or user-facing response.

Use the same model, size, and quality only when the configured provider supports them. Do not change models silently. For a non-Codex revision that must preserve an existing image, use an Images edit endpoint only when the configured provider supports it; otherwise regenerate one corrected slide.

## Workflow

1. Inspect all supplied copy, data, references, and revision targets at original resolution.
2. Select one page pattern from [style guide](references/style-guide.md): `cover`, `agenda`, `product-architecture`, `workflow`, `comparison`, `benchmark`, `strategy`, or `closing`.
3. Preserve requested copy, values, units, grouping, order, and relationships exactly. Ask for missing facts instead of inventing them.
4. For repeatable prompting, normalize the content as UTF-8 JSON and compile it:

   ```bash
   python3 scripts/compose_prompt.py --input /absolute/slide.json --output /absolute/prompt.txt
   ```

   The compiler intentionally accepts additional structured fields and preserves them. Do not bypass validation only because a payload needs correction.
5. Before generating, tell the user the destination, one-slide-per-call approach, and maximum of three attempts. State that the output is a bitmap if an editable PPTX might be expected.
6. Use the runtime dispatch above to generate one slide. In Codex, preserve the `imagegen` skill's rule to emit no trailing user-facing text after the built-in ImageGen call. In a non-Codex host, report the final output path after the sibling CLI finishes. Inspect the image at original resolution and retry only for a blocking failure or poor readability.
7. Accept only when the page passes the checks in [style guide](references/style-guide.md). Use at most the initial call plus two repairs.

## Non-negotiable rules

- Keep one dominant message and a presentation-native grid; do not imitate a web dashboard.
- Use Huawei red selectively for narrative emphasis, gray for structure, and dark text for explanation.
- Never fabricate or redraw the Huawei flower mark or wordmark. Leave a clean brand area unless the user supplies an official asset for later compositing.
- Reject missing or corrupted copy, wrong values or relationships, malformed branding, clipping, unreadable text, and non-16:9 output.
- Prefer splitting an overloaded page over shrinking all text.
