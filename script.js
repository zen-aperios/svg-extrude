import * as THREE from "three";
import { OrbitControls } from "./vendor/three/examples/jsm/controls/OrbitControls.js";
import { SVGLoader } from "./vendor/three/examples/jsm/loaders/SVGLoader.js";
import { GLTFExporter } from "./vendor/three/examples/jsm/exporters/GLTFExporter.js";
import { OBJExporter } from "./vendor/three/examples/jsm/exporters/OBJExporter.js";

const stage = document.getElementById("stage");
const svgFileInput = document.getElementById("svgFile");
const useFillInput = document.getElementById("useFill");
const depthInput = document.getElementById("depth");
const bevelInput = document.getElementById("bevel");
const bevelModeInput = document.getElementById("bevelMode");
const taperStrengthInput = document.getElementById("taperStrength");
const smoothInput = document.getElementById("smooth");
const sizeInput = document.getElementById("sizePct");
const depthValue = document.getElementById("depthValue");
const bevelValue = document.getElementById("bevelValue");
const taperValue = document.getElementById("taperValue");
const smoothValue = document.getElementById("smoothValue");
const sizeValue = document.getElementById("sizeValue");
const loadSampleBtn = document.getElementById("loadSampleBtn");
const resetViewBtn = document.getElementById("resetViewBtn");
const exportGlbBtn = document.getElementById("exportGlbBtn");
const exportObjBtn = document.getElementById("exportObjBtn");
const statusEl = document.getElementById("status");

const SAMPLE_SVG_URL = "./D-with-red-dots.svg";
const DEFAULT_SVG_TEXT = `<svg width="1000" height="1210" viewBox="0 0 1000 1210" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M416.21 0H0C0 174.57 72.11 332.26 188.23 444.93C267.27 521.63 366.71 577.49 477.67 603.57C366.71 629.64 267.27 685.5 188.23 762.21C72.11 874.87 0 1032.56 0 1207.13V1209.08H385.16C750.11 1209.08 945.27 983.12 989.92 709.55C994.45 682.09 997.41 654.19 998.92 625.98C999.61 612 999.99 597.89 999.99 583.78C999.99 583.78 999.46 533.18 994.82 493.85C962.09 216.13 773.98 0 416.21 0ZM804.84 591.91C804.84 599.66 804.71 607.34 804.4 615.02L804.21 619.56C794.76 851.06 668.94 1031.17 386.87 1031.17H188.24V1029.53C245.8 836.32 395.12 682.72 585.62 618.99C603.38 613.07 621.52 607.9 640.03 603.56C621.52 599.22 603.38 594.05 585.62 588.13C395.18 524.46 245.99 370.98 188.3 177.9H411.05C689.59 177.9 803.83 354.23 804.84 587.56V591.9V591.91Z" fill="white"/>
<g id="visible-sharp-point-markers" opacity="0" pointer-events="none" aria-hidden="true">
  <circle id="outer-sharp-point" data-bevel="reduce" cx="477.67" cy="603.57" r="24" fill="transparent"/>
  <circle id="inner-sharp-point" data-bevel="reduce" cx="640.03" cy="603.56" r="24" fill="transparent"/>
</g>
</svg>`;
const loader = new SVGLoader();
const gltfExporter = new GLTFExporter();
const objExporter = new OBJExporter();

const renderer = new THREE.WebGLRenderer({ canvas: stage, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#111111");

const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 0, 8);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 1.5;
controls.maxDistance = 24;

const ambient = new THREE.AmbientLight("#ffffff", 1.2);
scene.add(ambient);

const key = new THREE.DirectionalLight("#ffffff", 2.8);
key.position.set(4, 6, 8);
scene.add(key);

const fill = new THREE.DirectionalLight("#bdbdbd", 1.1);
fill.position.set(-5, -3, 6);
scene.add(fill);

const root = new THREE.Group();
scene.add(root);

let currentSvgText = "";
let currentFileBase = "svg-extrude";
let currentMeshGroup = null;
let currentMarkers = [];

function setStatus(message){
  statusEl.textContent = message;
}

function syncLabels(){
  depthValue.textContent = depthInput.value;
  bevelValue.textContent = bevelInput.value;
  taperValue.textContent = `${Number(taperStrengthInput.value || 1)}`.replace(/\.0+$/, "");
  smoothValue.textContent = smoothInput.value;
  sizeValue.textContent = `${Number(sizeInput.value || 100) / 100}`.replace(/\.0+$/, "");
}

function extractBevelMarkers(svgText){
  const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");
  return [...doc.querySelectorAll('[data-bevel="reduce"]')]
    .map((node)=>{
      const cx = Number(node.getAttribute("cx"));
      const cy = Number(node.getAttribute("cy"));
      const radius = Number(node.getAttribute("r")) || 0;
      if (!Number.isFinite(cx) || !Number.isFinite(cy) || radius <= 0) return null;
      return {
        id: node.getAttribute("id") || "",
        x: cx,
        y: cy,
        radius
      };
    })
    .filter(Boolean);
}

function parseCleanSvg(svgText){
  const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");
  doc.querySelectorAll("[data-bevel], [data-bevel-stop], .bevel-stop").forEach((node)=>{
    node.parentNode?.removeChild(node);
  });
  return new XMLSerializer().serializeToString(doc);
}

function getExtrudeSettings(){
  const curveSegments = Math.max(Number(smoothInput.value) || 48, 4);
  const depth = Math.max(Number(depthInput.value) || 120, 1);
  const bevel = Math.max(Number(bevelInput.value) || 0, 0);

  return {
    depth,
    steps: 1,
    curveSegments,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: bevel > 0 ? 6 : 0,
    bevelOffset: 0
  };
}

function applyBevelTaperToGeometry(geometry, markers, extrudeSettings){
  if (bevelModeInput.value !== "taper") return;
  if (!markers.length || !extrudeSettings.bevelEnabled || extrudeSettings.bevelThickness <= 0) return;

  const positions = geometry.attributes.position;
  const taperStrength = Math.max(Number(taperStrengthInput.value) || 0, 0);
  if (taperStrength <= 0) return;

  const frontLimit = extrudeSettings.bevelThickness * 1.15;
  const backLimit = extrudeSettings.depth - extrudeSettings.bevelThickness * 1.15;

  for (let i = 0; i < positions.count; i += 1){
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);

    const isFrontLayer = z <= frontLimit;
    const isBackLayer = z >= backLimit;
    if (!isFrontLayer && !isBackLayer) continue;

    let bestMarker = null;
    let bestInfluence = 0;

    for (const marker of markers){
      const dx = marker.x - x;
      const dy = marker.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist >= marker.radius) continue;
      const influence = (1 - dist / marker.radius) * taperStrength;
      if (influence > bestInfluence){
        bestInfluence = influence;
        bestMarker = marker;
      }
    }

    if (!bestMarker || bestInfluence <= 0) continue;

    positions.setX(i, THREE.MathUtils.lerp(x, bestMarker.x, bestInfluence));
    positions.setY(i, THREE.MathUtils.lerp(y, bestMarker.y, bestInfluence));
    positions.setZ(
      i,
      isFrontLayer
        ? THREE.MathUtils.lerp(z, 0, bestInfluence)
        : THREE.MathUtils.lerp(z, extrudeSettings.depth, bestInfluence)
    );
  }

  positions.needsUpdate = true;
  geometry.computeVertexNormals();
}

function createMaterial(fillColor){
  const color = fillColor && fillColor !== "none" ? new THREE.Color(fillColor) : new THREE.Color("#f4efe6");
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.38,
    metalness: 0.02
  });
}

function clearCurrentMesh(){
  if (!currentMeshGroup) return;
  root.remove(currentMeshGroup);
  currentMeshGroup.traverse((child)=>{
    if (child.isMesh){
      child.geometry?.dispose?.();
      if (Array.isArray(child.material)){
        child.material.forEach((material)=>material?.dispose?.());
      } else {
        child.material?.dispose?.();
      }
    }
  });
  currentMeshGroup = null;
}

function buildMeshFromSvg(svgText){
  const parsed = loader.parse(parseCleanSvg(svgText));
  const group = new THREE.Group();
  group.scale.y = -1;
  let made = 0;
  const extrudeSettings = getExtrudeSettings();

  parsed.paths.forEach((path)=>{
    const style = path.userData?.style || {};
    if (useFillInput.checked && (style.fill === "none" || parseFloat(style.fillOpacity || 1) === 0)){
      return;
    }

    const shapes = SVGLoader.createShapes(path);
    shapes.forEach((shape)=>{
      const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
      applyBevelTaperToGeometry(geometry, currentMarkers, extrudeSettings);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, createMaterial(style.fill));
      group.add(mesh);
      made += 1;
    });
  });

  if (!made){
    throw new Error("No filled shapes found. Convert strokes or text to filled outlines first.");
  }

  const bounds = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  bounds.getSize(size);
  bounds.getCenter(center);
  group.position.sub(center);

  const maxDim = Math.max(size.x, size.y, size.z, 1);
  const scaleTarget = Math.max(Number(sizeInput.value) || 100, 1) / 100;
  const scale = scaleTarget / maxDim;
  group.scale.multiplyScalar(scale);
  return { group, bounds: new THREE.Box3().setFromObject(group) };
}

function frameCurrentObject(){
  if (!currentMeshGroup) return;
  const box = new THREE.Box3().setFromObject(currentMeshGroup);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 1);
  const fitHeightDistance = maxDim / (2 * Math.tan((camera.fov * Math.PI) / 360));
  const fitWidthDistance = fitHeightDistance / camera.aspect;
  const distance = Math.max(fitHeightDistance, fitWidthDistance) * 1.45;

  camera.position.set(center.x, center.y, center.z + distance);
  camera.near = Math.max(distance / 100, 0.01);
  camera.far = Math.max(distance * 20, 100);
  camera.updateProjectionMatrix();

  controls.target.copy(center);
  controls.update();
}

function rebuild(){
  if (!currentSvgText) return;
  try{
    clearCurrentMesh();
    const { group } = buildMeshFromSvg(currentSvgText);
    currentMeshGroup = group;
    root.add(currentMeshGroup);
    frameCurrentObject();
    setStatus(`Built ${currentFileBase}.svg`);
  }catch (error){
    setStatus(error?.message || "Failed to build SVG.");
  }
}

async function loadSvgText(svgText, baseName = "svg-extrude", shouldFrame = true){
  currentSvgText = svgText;
  currentMarkers = extractBevelMarkers(svgText);
  currentFileBase = (baseName.replace(/\.svg$/i, "") || "svg-extrude").replace(/[^\w-]+/g, "-");
  try{
    clearCurrentMesh();
    const { group } = buildMeshFromSvg(svgText);
    currentMeshGroup = group;
    root.add(currentMeshGroup);
    if (shouldFrame) frameCurrentObject();
    setStatus(`Loaded ${currentFileBase}.svg`);
  }catch (error){
    setStatus(error?.message || "Failed to load SVG.");
  }
}

async function loadSampleSvg(){
  try{
    const response = await fetch(SAMPLE_SVG_URL);
    if (!response.ok) throw new Error(`Sample SVG failed to load (${response.status}).`);
    const text = await response.text();
    await loadSvgText(text, "D-with-red-dots", true);
  } catch (error){
    console.warn("Falling back to inline SVG sample.", error);
    await loadSvgText(DEFAULT_SVG_TEXT, "D-with-red-dots", true);
  }
}

function cloneForExport(){
  if (!currentMeshGroup) return null;
  const clone = currentMeshGroup.clone(true);
  clone.updateMatrixWorld(true);
  clone.traverse((child)=>{
    if (!child.isMesh) return;
    child.geometry = child.geometry.clone();
    child.geometry.applyMatrix4(child.matrixWorld);
    child.position.set(0, 0, 0);
    child.rotation.set(0, 0, 0);
    child.scale.set(1, 1, 1);
    child.updateMatrixWorld(true);
  });
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, 0, 0);
  clone.scale.set(1, 1, 1);
  clone.updateMatrixWorld(true);
  return clone;
}

function downloadBlob(filename, blob){
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
}

function exportObj(){
  const exportRoot = cloneForExport();
  if (!exportRoot){
    setStatus("Load an SVG before exporting.");
    return;
  }
  const text = objExporter.parse(exportRoot);
  downloadBlob(`${currentFileBase}.obj`, new Blob([text], { type: "text/plain;charset=utf-8" }));
  setStatus(`Exported ${currentFileBase}.obj`);
}

function exportGlb(){
  const exportRoot = cloneForExport();
  if (!exportRoot){
    setStatus("Load an SVG before exporting.");
    return;
  }
  gltfExporter.parse(
    exportRoot,
    (result)=>{
      if (!(result instanceof ArrayBuffer)){
        setStatus("GLB export failed.");
        return;
      }
      downloadBlob(`${currentFileBase}.glb`, new Blob([result], { type: "model/gltf-binary" }));
      setStatus(`Exported ${currentFileBase}.glb`);
    },
    (error)=>{
      setStatus(error?.message || "GLB export failed.");
    },
    { binary: true, onlyVisible: true }
  );
}

function animate(){
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

window.addEventListener("resize", ()=>{
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

svgFileInput.addEventListener("change", async (event)=>{
  const file = event.target.files?.[0];
  if (!file) return;
  const text = await file.text();
  await loadSvgText(text, file.name, true);
});

[useFillInput, depthInput, bevelInput, bevelModeInput, taperStrengthInput, smoothInput, sizeInput].forEach((input)=>{
  input.addEventListener("input", ()=>{
    syncLabels();
    rebuild();
  });
});

loadSampleBtn.addEventListener("click", async ()=>{
  await loadSampleSvg();
});

resetViewBtn.addEventListener("click", ()=>{
  frameCurrentObject();
  setStatus("View reset.");
});

exportObjBtn.addEventListener("click", exportObj);
exportGlbBtn.addEventListener("click", exportGlb);

syncLabels();
animate();
loadSampleSvg();
