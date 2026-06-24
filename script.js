import {
  stage,
  svgFileInput,
  useFillInput,
  depthInput,
  bevelInput,
  bevelModeInput,
  taperStrengthInput,
  smoothInput,
  sizeInput,
  loadSampleBtn,
  resetViewBtn,
  exportGlbBtn,
  exportObjBtn,
  liveInputs,
  setStatus,
  syncLabels,
} from "./dom.js";
import { SAMPLE_SVG_URL, DEFAULT_SVG_TEXT } from "./sampleSvg.js";
import { createScene, clearMesh, frameObject, startRenderLoop, bindResize } from "./scene.js";
import { extractBevelMarkers, buildMeshFromSvg } from "./svgExtrusion.js";
import { exportGlb, exportObj } from "./exporters.js";

const { renderer, scene, camera, controls, root } = createScene(stage);

let currentSvgText = "";
let currentFileBase = "svg-extrude";
let currentMeshGroup = null;
let currentMarkers = [];

function buildInputsContext() {
  return {
    useFillInput,
    depthInput,
    bevelInput,
    bevelModeInput,
    taperStrengthInput,
    smoothInput,
    sizeInput,
  };
}

function rebuildSceneMesh(shouldFrame = true) {
  if (!currentSvgText) return;

  try {
    currentMeshGroup = clearMesh(root, currentMeshGroup);
    currentMeshGroup = buildMeshFromSvg(currentSvgText, currentMarkers, {
      inputs: buildInputsContext(),
    });
    root.add(currentMeshGroup);

    if (shouldFrame) {
      frameObject(camera, controls, currentMeshGroup);
    }

    setStatus(`Loaded ${currentFileBase}.svg`);
  } catch (error) {
    setStatus(error?.message || "Failed to build SVG.");
  }
}

async function loadSvgText(svgText, baseName = "svg-extrude", shouldFrame = true) {
  currentSvgText = svgText;
  currentMarkers = extractBevelMarkers(svgText);
  currentFileBase = (baseName.replace(/\.svg$/i, "") || "svg-extrude").replace(/[^\w-]+/g, "-");
  rebuildSceneMesh(shouldFrame);
}

async function loadSampleSvg() {
  try {
    const response = await fetch(SAMPLE_SVG_URL);
    if (!response.ok) {
      throw new Error(`Sample SVG failed to load (${response.status}).`);
    }

    const text = await response.text();
    await loadSvgText(text, "D-with-red-dots", true);
  } catch (error) {
    console.warn("Falling back to inline SVG sample.", error);
    await loadSvgText(DEFAULT_SVG_TEXT, "D-with-red-dots", true);
  }
}

svgFileInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  const text = await file.text();
  await loadSvgText(text, file.name, true);
});

liveInputs.forEach((input) => {
  input.addEventListener("input", () => {
    syncLabels();
    rebuildSceneMesh(true);
  });
});

loadSampleBtn.addEventListener("click", loadSampleSvg);

resetViewBtn.addEventListener("click", () => {
  frameObject(camera, controls, currentMeshGroup);
  setStatus("View reset.");
});

exportObjBtn.addEventListener("click", () => {
  exportObj(currentMeshGroup, currentFileBase, setStatus);
});

exportGlbBtn.addEventListener("click", () => {
  exportGlb(currentMeshGroup, currentFileBase, setStatus);
});

syncLabels();
bindResize(renderer, camera);
startRenderLoop(renderer, scene, camera, controls);
loadSampleSvg();
