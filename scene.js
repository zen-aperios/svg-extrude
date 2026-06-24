import * as THREE from "three";
import { OrbitControls } from "./vendor/three/examples/jsm/controls/OrbitControls.js";

export function createScene(stage) {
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

  scene.add(new THREE.AmbientLight("#ffffff", 1.2));

  const key = new THREE.DirectionalLight("#ffffff", 2.8);
  key.position.set(4, 6, 8);
  scene.add(key);

  const fill = new THREE.DirectionalLight("#bdbdbd", 1.1);
  fill.position.set(-5, -3, 6);
  scene.add(fill);

  const root = new THREE.Group();
  scene.add(root);

  return { THREE, renderer, scene, camera, controls, root };
}

export function clearMesh(root, meshGroup) {
  if (!meshGroup) return null;

  root.remove(meshGroup);
  meshGroup.traverse((child) => {
    if (!child.isMesh) return;
    child.geometry?.dispose?.();

    if (Array.isArray(child.material)) {
      child.material.forEach((material) => material?.dispose?.());
      return;
    }

    child.material?.dispose?.();
  });

  return null;
}

export function frameObject(camera, controls, meshGroup) {
  if (!meshGroup) return;

  const box = new THREE.Box3().setFromObject(meshGroup);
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

export function startRenderLoop(renderer, scene, camera, controls) {
  function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  }

  animate();
}

export function bindResize(renderer, camera) {
  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}
