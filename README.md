# SVG Extrude

Minimal browser-based SVG extrusion utility built with Three.js.

## What It Does

This repo is a stripped-back utility for turning flat SVG artwork into simple 3D geometry in the browser.

Workflow:

1. Upload an SVG file.
2. Adjust `Depth`, `Bevel`, `Smooth`, and `Scale`.
3. Preview the result in Three.js.
4. Export the mesh as `glb` or `obj`.

The tool uses filled SVG shapes for extrusion, centers the result automatically, and includes an inline sample so it still works locally without needing an attached demo SVG in the repo.

## Controls

- `Use SVG Fills`
- `Depth`
- `Bevel`
- `Bevel Mode`
- `Taper Strength`
- `Smooth`
- `Scale`
- `Load Sample`
- `Reset View`
- `Export GLB`
- `Export OBJ`

## Local

```bash
npm run serve
```

Then open:

```txt
http://127.0.0.1:8001/
```

## Notes

- Best results come from SVGs that already use filled outlines.
- If text or strokes do not build correctly, convert them to filled shapes before importing.
- `D-with-red-dots.svg` is the current sharp-point test asset and loads on startup.

## Bevel Handoff

The current taper system is a cleanup pass on top of Three.js `ExtrudeGeometry`.

- `uniform` mode uses Three's normal global bevel values.
- `taper` mode reads SVG marker circles with `data-bevel="reduce"` and tries to collapse the front/back bevel rings toward those points.

This is the part that still needs a deeper fix. Three.js does not support true per-corner bevel control, so the current taper is post-processed geometry, not a real native corner bevel solution.

If someone else is taking over the bevel work, the key files are:

- [script.js](./script.js): app wiring and handoff flow
- [svgExtrusion.js](./svgExtrusion.js): SVG parsing, marker extraction, bevel settings, taper logic
- [D-with-red-dots.svg](./D-with-red-dots.svg): current repro shape with the two waist-point markers
