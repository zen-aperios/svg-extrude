import * as THREE from "three";
import { SVGLoader } from "./vendor/three/examples/jsm/loaders/SVGLoader.js";

const loader = new SVGLoader();

export function extractBevelMarkers(svgText) {
  const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");

  return [...doc.querySelectorAll('[data-bevel="reduce"]')]
    .map((node) => {
      const x = Number(node.getAttribute("cx"));
      const y = Number(node.getAttribute("cy"));
      const radius = Number(node.getAttribute("r")) || 0;

      if (!Number.isFinite(x) || !Number.isFinite(y) || radius <= 0) return null;

      return {
        id: node.getAttribute("id") || "",
        x,
        y,
        radius,
      };
    })
    .filter(Boolean);
}

export function parseCleanSvg(svgText) {
  const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");

  // Marker nodes are only authoring hints. They should never become geometry.
  doc.querySelectorAll("[data-bevel], [data-bevel-stop], .bevel-stop").forEach((node) => {
    node.parentNode?.removeChild(node);
  });

  return new XMLSerializer().serializeToString(doc);
}

export function getExtrudeSettings(inputs) {
  const curveSegments = Math.max(Number(inputs.smoothInput.value) || 48, 4);
  const depth = Math.max(Number(inputs.depthInput.value) || 120, 1);
  const bevel = Math.max(Number(inputs.bevelInput.value) || 0, 0);

  return {
    depth,
    steps: 1,
    curveSegments,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: bevel > 0 ? 6 : 0,
    bevelOffset: 0,
  };
}

/**
 * Best-effort taper pass for the existing Three.js bevel.
 *
 * Three's ExtrudeGeometry only supports one bevel profile for the whole shape.
 * This function tries to collapse the bevel rings near marked points after the
 * geometry is built, so sharp waist/tip areas can visually trend toward a 0 bevel.
 *
 * This is the handoff area for anyone trying to truly solve per-corner beveling.
 * Right now it is geometry post-processing, not a native per-corner bevel system.
 */
export function applyBevelTaperToGeometry(geometry, markers, extrudeSettings, bevelMode, taperStrength) {
  if (bevelMode !== "taper") return;
  if (!markers.length || !extrudeSettings.bevelEnabled || extrudeSettings.bevelThickness <= 0) return;
  if (taperStrength <= 0) return;

  const positions = geometry.attributes.position;
  const frontLimit = extrudeSettings.bevelThickness * 1.15;
  const backLimit = extrudeSettings.depth - extrudeSettings.bevelThickness * 1.15;

  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index);
    const y = positions.getY(index);
    const z = positions.getZ(index);

    const isFrontLayer = z <= frontLimit;
    const isBackLayer = z >= backLimit;
    if (!isFrontLayer && !isBackLayer) continue;

    let bestMarker = null;
    let bestInfluence = 0;

    for (const marker of markers) {
      const dx = marker.x - x;
      const dy = marker.y - y;
      const distance = Math.hypot(dx, dy);
      if (distance >= marker.radius) continue;

      const influence = (1 - distance / marker.radius) * taperStrength;
      if (influence <= bestInfluence) continue;

      bestInfluence = influence;
      bestMarker = marker;
    }

    if (!bestMarker || bestInfluence <= 0) continue;

    positions.setX(index, THREE.MathUtils.lerp(x, bestMarker.x, bestInfluence));
    positions.setY(index, THREE.MathUtils.lerp(y, bestMarker.y, bestInfluence));
    positions.setZ(
      index,
      isFrontLayer
        ? THREE.MathUtils.lerp(z, 0, bestInfluence)
        : THREE.MathUtils.lerp(z, extrudeSettings.depth, bestInfluence)
    );
  }

  positions.needsUpdate = true;
  geometry.computeVertexNormals();
}

export function createMaterial(fillColor) {
  const color =
    fillColor && fillColor !== "none" ? new THREE.Color(fillColor) : new THREE.Color("#f4efe6");

  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.38,
    metalness: 0.02,
  });
}

export function buildMeshFromSvg(svgText, markers, options) {
  const parsed = loader.parse(parseCleanSvg(svgText));
  const group = new THREE.Group();
  group.scale.y = -1;

  let builtCount = 0;
  const extrudeSettings = getExtrudeSettings(options.inputs);

  parsed.paths.forEach((path) => {
    const style = path.userData?.style || {};

    if (
      options.inputs.useFillInput.checked &&
      (style.fill === "none" || parseFloat(style.fillOpacity || 1) === 0)
    ) {
      return;
    }

    const shapes = SVGLoader.createShapes(path);
    shapes.forEach((shape) => {
      const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
      applyBevelTaperToGeometry(
        geometry,
        markers,
        extrudeSettings,
        options.inputs.bevelModeInput.value,
        Math.max(Number(options.inputs.taperStrengthInput.value) || 0, 0)
      );
      geometry.computeVertexNormals();

      const mesh = new THREE.Mesh(geometry, createMaterial(style.fill));
      group.add(mesh);
      builtCount += 1;
    });
  });

  if (!builtCount) {
    throw new Error("No filled shapes found. Convert strokes or text to filled outlines first.");
  }

  const bounds = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  bounds.getSize(size);
  bounds.getCenter(center);
  group.position.sub(center);

  const maxDim = Math.max(size.x, size.y, size.z, 1);
  const scaleTarget = Math.max(Number(options.inputs.sizeInput.value) || 100, 1) / 100;
  const scale = scaleTarget / maxDim;
  group.scale.multiplyScalar(scale);

  return group;
}
