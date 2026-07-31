---
name: image-to-editable-svg
description: Reconstruct architecture diagrams, product diagrams, workflows, and presentation graphics from PNG/JPEG/screenshots into semantic, editable SVG optimized for native PowerPoint conversion. Use when an image must be converted into an editable SVG/PPTX, when arrows and connectors must remain native PowerPoint line arrows, or when an existing SVG needs cleanup before svg2pptx conversion.
---

# Image to Editable SVG

Rebuild the diagram semantically instead of auto-tracing pixels. Preserve the user's categories, labels, hierarchy, and relationships while expressing them with SVG primitives that convert cleanly to editable PowerPoint objects.

## Workflow

1. Inspect the source image at original resolution. Record its canvas ratio, sections, cards, labels, connectors, colors, and reading order.
2. Build a semantic inventory before authoring: containers, nodes, text, arrows, decorative elements, and repeated styles. Do not rename, merge, or recategorize user-defined concepts unless requested.
3. Reconstruct the image as SVG with a root `width`, `height`, and `viewBox`. Prefer `rect`, `line`, `path`, `circle`, `ellipse`, `polygon`, `polyline`, and `text`.
4. Encode arrows semantically. Use a `<line>` for a straight arrow. Use one orthogonal `<polyline data-pptx-connector="elbow">` for a multi-segment route. Put `marker-start` or `marker-end` on the owning element. Never represent an arrow as separate line segments or as a line plus an independent triangle.
5. Keep text as `<text>`, not outlines. Set `font-family`, `font-size`, `font-weight`, `fill`, and `text-anchor` explicitly. Use one logical label per text object; use `data-pptx-textbox` for sibling lines that must become one PowerPoint text box.
6. Run the bundled preflight validator:

   ```bash
   python3 scripts/validate_pptx_svg.py output.svg --strict
   ```

7. Fix every error and review warnings. Render or inspect the SVG once to verify layout and arrow direction.
8. If the user also requests PowerPoint, invoke the `svg2pptx` skill only after preflight passes. Verify `skipped 0` and inspect the resulting PPTX DrawingML for native arrow ends.

## Authoring rules

- Use semantic reconstruction for diagrams. Do not use bitmap vectorization or embed the source image as a full-slide `<image>`.
- Reuse `<defs><marker>` definitions for arrowheads. The marker must contain a simple triangle, diamond, or oval that the downstream converter can classify.
- Encode every orthogonal multi-segment arrow as one `<polyline data-pptx-connector="elbow">`. The polyline must contain at least three points, span both axes, and contain only horizontal or vertical segments.
- Match marker color to the owning line. Use `context-stroke` only when the target converter is verified to support it; otherwise define color-specific markers.
- Preserve straight and orthogonal routing. Do not silently turn an elbow connector into a diagonal line.
- Avoid filters, masks, `foreignObject`, complex CSS selectors, text outlines, and unnecessary path conversion.
- Use stable IDs for important nodes and arrow markers. Add `data-pptx-role="node"` and `data-pptx-role="connector"` when future connector binding may be required.
- Treat PowerPoint connector attachment as a separate capability. An elbow polyline becomes one named PowerPoint group of native line segments, selected and moved as a whole by default. It does not attach to or auto-route between nodes.

## Quality gate

Do not deliver until all of the following are true:

- The SVG contains no embedded full-canvas raster image.
- No likely arrow is encoded as line plus detached triangle.
- Every orthogonal multi-segment arrow is one explicitly marked elbow polyline, not adjacent line objects.
- Every marker reference resolves to a `<marker>` definition.
- Text remains editable and has explicit typography.
- The diagram's categories, containment, and connection directions match the source.
- The validator exits successfully in strict mode.

Read [references/svg-authoring-contract.md](references/svg-authoring-contract.md) when authoring markers, multi-segment arrows, or preparing an SVG for native PPTX conversion.

## Validation output

The validator reports `ERROR`, `WARNING`, and `INFO` findings and exits nonzero for errors. With `--strict`, warnings also fail the check. Use `--json` for automation and regression tests.
