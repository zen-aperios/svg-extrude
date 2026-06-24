export const stage = document.getElementById("stage");
export const svgFileInput = document.getElementById("svgFile");
export const useFillInput = document.getElementById("useFill");
export const depthInput = document.getElementById("depth");
export const bevelInput = document.getElementById("bevel");
export const bevelModeInput = document.getElementById("bevelMode");
export const taperStrengthInput = document.getElementById("taperStrength");
export const smoothInput = document.getElementById("smooth");
export const sizeInput = document.getElementById("sizePct");
export const depthValue = document.getElementById("depthValue");
export const bevelValue = document.getElementById("bevelValue");
export const taperValue = document.getElementById("taperValue");
export const smoothValue = document.getElementById("smoothValue");
export const sizeValue = document.getElementById("sizeValue");
export const loadSampleBtn = document.getElementById("loadSampleBtn");
export const resetViewBtn = document.getElementById("resetViewBtn");
export const exportGlbBtn = document.getElementById("exportGlbBtn");
export const exportObjBtn = document.getElementById("exportObjBtn");
export const statusEl = document.getElementById("status");

export const liveInputs = [
  useFillInput,
  depthInput,
  bevelInput,
  bevelModeInput,
  taperStrengthInput,
  smoothInput,
  sizeInput,
];

export function setStatus(message) {
  statusEl.textContent = message;
}

export function syncLabels() {
  depthValue.textContent = depthInput.value;
  bevelValue.textContent = bevelInput.value;
  taperValue.textContent = `${Number(taperStrengthInput.value || 1)}`.replace(/\.0+$/, "");
  smoothValue.textContent = smoothInput.value;
  sizeValue.textContent = `${Number(sizeInput.value || 100) / 100}`.replace(/\.0+$/, "");
}
