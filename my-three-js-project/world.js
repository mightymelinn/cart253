import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Octree } from 'three/addons/math/Octree.js';

// For scene, camera, render, lights, floor, anything related to environment.

// set up
export const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0b0b');
export const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 1000);
camera.position.set(14.56, 1.6, 12.30);

export const renderer = new THREE.WebGLRenderer();
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.getElementById('game').appendChild(renderer.domElement);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture;
scene.environmentIntensity = 0.2;

// add outline highlight
export const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

export const outlinePass = new OutlinePass(new THREE.Vector2(innerWidth, innerHeight), scene, camera);
outlinePass.visibleEdgeColor.set('white');
outlinePass.edgeStrength = 3;
outlinePass.edgeGlow = 1;
composer.addPass(outlinePass);

composer.addPass(new OutputPass());

// add ambient sound
export const ambience = new Audio('ES_Fluxure - Ethan Sloan.mp3');
ambience.loop = true;
ambience.volume = 0.3;

// add lights (moonlight)
const sun = new THREE.DirectionalLight('#9fb4d9', 1);
sun.position.set(20, 40, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, far: 150 });
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun);

scene.add(new THREE.HemisphereLight('#8fa3c7', '#1a1a1a', 0.3));

// add fog
scene.fog = new THREE.FogExp2('#0b0b0b', 0.06);

// add flashlight (follows the camera)
const flashlight = new THREE.SpotLight('#fff2e0', 20, 25, Math.PI / 7, 0.4, 1.5);
camera.add(flashlight);
camera.add(flashlight.target);
flashlight.target.position.set(0, 0.3, -1);
scene.add(camera);

// add collision
export const solidBoxes = [];
export const worldOctree = new Octree();

// add game state
export const game = { started: false, ended: false, loaded: false };

// add environment
new GLTFLoader().load('Abandoned_school.glb', (gltf) => {
  const house = gltf.scene;
  scene.add(house);

// set up the environment
  house.position.y = 4.25;
  house.updateMatrixWorld(true);

  house.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
  });

// add collision
  worldOctree.fromGraphNode(house);

  game.loaded = true;
  document.getElementById('startText').textContent = 'Click anywhere to begin';
});

// add pickup items
export const items = [];
const itemModels = [
  { file: 'item_candle.glb', position: [5.44, 0, 31.64], scale: 0.2 }, // CHANGE LATER
  { file: 'item_pot.glb', position: [4.85, 0, -4.71], scale: 0.2 },    // CHANGE LATER
  { file: 'item_radio.glb', position: [-11.02, 0, -0.51], scale: 0.5 },  // CHANGE LATER
];

const itemLoader = new GLTFLoader();
for (const data of itemModels) {
  
  const item = new THREE.Group();
  item.position.set(...data.position);
  item.scale.setScalar(data.scale);
  scene.add(item);
  items.push(item);

  itemLoader.load(data.file, (gltf) => {
    gltf.scene.traverse((obj) => obj.castShadow = true);
    item.add(gltf.scene);
    item.userData.box = new THREE.Box3().setFromObject(item);
    solidBoxes.push(item.userData.box);
  });
}

export function updateWorld(dt) {
}