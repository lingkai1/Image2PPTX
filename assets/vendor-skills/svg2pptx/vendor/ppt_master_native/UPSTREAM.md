# Upstream provenance

This directory contains a vendored copy of PPT Master's native SVG-to-DrawingML converter. It is used at runtime by `svg2pptx` and does not require an external `ppt-master` checkout.

- Repository: [hugohe3/ppt-master](https://github.com/hugohe3/ppt-master)
- Revision at sync: `2b337bec18c2cb1381fee2dfca2e6f6fed463ce6`
- License: MIT; see `LICENSE`.
- Source directory: [skills/ppt-master/scripts](https://github.com/hugohe3/ppt-master/tree/2b337bec18c2cb1381fee2dfca2e6f6fed463ce6/skills/ppt-master/scripts).

## Local divergences to preserve or re-evaluate after refresh

- `svg_to_pptx/drawingml_elements.py`: single-line and merged-paragraph
  text-frame widths use a `1.25` safety factor instead of upstream's narrower
  estimates. This prevents mixed Chinese/Latin labels from wrapping in
  PowerPoint-compatible viewers that ignore or inconsistently honor DrawingML
  `wrap="none"`.
- `svg_to_pptx/drawingml_elements.py`: merged paragraphs marked with
  `data-paragraph-wrap="none"` keep their authored hard line breaks instead of
  being reflowed by PowerPoint.
- `svg_to_pptx/drawingml_elements.py`: orthogonal SVG polylines explicitly
  marked with `data-pptx-connector="elbow"` use native `bentConnector2` or
  `bentConnector3` shapes when the authored route is exactly representable.
  Aligned-endpoint U routes use a 0.01 px endpoint nudge to avoid a zero OOXML
  transform extent while remaining visually aligned. Longer routes fall back
  to one continuous custom-geometry shape with in-shape marker paths. Unmarked
  polylines retain the upstream behavior.
