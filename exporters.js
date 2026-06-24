import { GLTFExporter } from "./vendor/three/examples/jsm/exporters/GLTFExporter.js";
import { OBJExporter } from "./vendor/three/examples/jsm/exporters/OBJExporter.js";

const gltfExporter = new GLTFExporter();
const objExporter = new OBJExporter();

export function cloneForExport(meshGroup) {
  if (!meshGroup) return null;

  const clone = meshGroup.clone(true);
  clone.updateMatrixWorld(true);

  clone.traverse((child) => {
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

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportObj(meshGroup, fileBase, setStatus) {
  const exportRoot = cloneForExport(meshGroup);
  if (!exportRoot) {
    setStatus("Load an SVG before exporting.");
    return;
  }

  const text = objExporter.parse(exportRoot);
  downloadBlob(`${fileBase}.obj`, new Blob([text], { type: "text/plain;charset=utf-8" }));
  setStatus(`Exported ${fileBase}.obj`);
}

export function exportGlb(meshGroup, fileBase, setStatus) {
  const exportRoot = cloneForExport(meshGroup);
  if (!exportRoot) {
    setStatus("Load an SVG before exporting.");
    return;
  }

  gltfExporter.parse(
    exportRoot,
    (result) => {
      if (!(result instanceof ArrayBuffer)) {
        setStatus("GLB export failed.");
        return;
      }

      downloadBlob(`${fileBase}.glb`, new Blob([result], { type: "model/gltf-binary" }));
      setStatus(`Exported ${fileBase}.glb`);
    },
    (error) => {
      setStatus(error?.message || "GLB export failed.");
    },
    { binary: true, onlyVisible: true }
  );
}
