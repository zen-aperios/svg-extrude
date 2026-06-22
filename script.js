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
const smoothInput = document.getElementById("smooth");
const sizeInput = document.getElementById("sizePct");
const depthValue = document.getElementById("depthValue");
const bevelValue = document.getElementById("bevelValue");
const smoothValue = document.getElementById("smoothValue");
const sizeValue = document.getElementById("sizeValue");
const loadSampleBtn = document.getElementById("loadSampleBtn");
const resetViewBtn = document.getElementById("resetViewBtn");
const exportGlbBtn = document.getElementById("exportGlbBtn");
const exportObjBtn = document.getElementById("exportObjBtn");
const statusEl = document.getElementById("status");
const controlsPanel = document.querySelector(".controls");

const DEFAULT_SVG_URL = "./D.svg";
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

function setStatus(message){
  statusEl.textContent = message;
}

function syncLabels(){
  depthValue.textContent = depthInput.value;
  bevelValue.textContent = bevelInput.value;
  smoothValue.textContent = smoothInput.value;
  sizeValue.textContent = sizeInput.value;
}

function parseCleanSvg(svgText){
  const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");
  doc.querySelectorAll("[data-bevel], [data-bevel-stop], .bevel-stop").forEach((node)=>{
    node.parentNode?.removeChild(node);
  });
  return new XMLSerializer().serializeToString(doc);
}

function getExtrudeSettings(shape){
  const curveSegments = Math.max(Number(smoothInput.value) || 48, 4);
  const depth = Math.max(Number(depthInput.value) || 120, 1);
  const bevelRaw = Math.max(Number(bevelInput.value) || 0, 0);
  const points = shape.getPoints(Math.max(curveSegments, 32));
  const box = new THREE.Box2().makeEmpty();
  points.forEach((point)=>box.expandByPoint(point));
  const size = new THREE.Vector2().copy(box.max).sub(box.min);
  const minDim = Math.max(Math.min(size.x, size.y), 1e-3);
  const bevelNorm = THREE.MathUtils.clamp(bevelRaw / 1200, 0, 1);
  const bevelSize = minDim * 0.09 * Math.pow(bevelNorm, 0.58);
  const bevelEnabled = bevelSize > 1e-5;

  return {
    depth,
    steps: 1,
    curveSegments,
    bevelEnabled,
    bevelSize,
    bevelThickness: bevelEnabled ? Math.min(depth * 0.42, Math.max(bevelSize * 1.16, minDim * 0.002)) : 0,
    bevelSegments: bevelEnabled ? THREE.MathUtils.clamp(Math.round(THREE.MathUtils.lerp(2, 12, Math.sqrt(bevelNorm))), 2, 12) : 0,
    bevelOffset: 0
  };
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

  parsed.paths.forEach((path)=>{
    const style = path.userData?.style || {};
    if (useFillInput.checked && (style.fill === "none" || parseFloat(style.fillOpacity || 1) === 0)){
      return;
    }

    const shapes = SVGLoader.createShapes(path);
    shapes.forEach((shape)=>{
      const geometry = new THREE.ExtrudeGeometry(shape, getExtrudeSettings(shape));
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

  const scale = Math.max(Number(sizeInput.value) || 72, 1) / 100;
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
  const panelRect = controlsPanel?.getBoundingClientRect?.();
  if (panelRect){
    const visibleCenterX = (panelRect.right + window.innerWidth) * 0.5;
    const ndcOffset = (visibleCenterX / window.innerWidth) * 2 - 1;
    const halfHeight = Math.tan((camera.fov * Math.PI) / 360) * distance;
    const halfWidth = halfHeight * camera.aspect;
    const horizontalShift = -ndcOffset * halfWidth;
    camera.position.x += horizontalShift;
    controls.target.x += horizontalShift;
  }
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

[useFillInput, depthInput, bevelInput, smoothInput, sizeInput].forEach((input)=>{
  input.addEventListener("input", ()=>{
    syncLabels();
    rebuild();
  });
});

loadSampleBtn.addEventListener("click", async ()=>{
  const response = await fetch(DEFAULT_SVG_URL);
  const text = await response.text();
  await loadSvgText(text, "D", true);
});

resetViewBtn.addEventListener("click", ()=>{
  frameCurrentObject();
  setStatus("View reset.");
});

exportObjBtn.addEventListener("click", exportObj);
exportGlbBtn.addEventListener("click", exportGlb);

syncLabels();
animate();

fetch(DEFAULT_SVG_URL)
  .then((response)=>response.text())
  .then((text)=>loadSvgText(text, "D", true))
  .catch(()=>{
    setStatus("Ready. Load an SVG to begin.");
  });
