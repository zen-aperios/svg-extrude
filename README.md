# SVG Extrude

Minimal browser-based SVG extrusion utility built with Three.js.

## What It Does

This repo is a stripped-back utility for turning flat SVG artwork into simple 3D geometry in the browser.

Workflow:

1. Upload an SVG file.
2. Adjust `Depth`, `Smooth`, and `Scale`.
3. Preview the result in Three.js.
4. Export the mesh as `glb` or `obj`.

The tool uses filled SVG shapes for extrusion, centers the result automatically, and includes an inline sample so it still works locally without needing an attached demo SVG in the repo.

## Controls

- `Use SVG Fills`
- `Depth`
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
