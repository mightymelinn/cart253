import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Capsule } from 'three/addons/math/Capsule.js';
import { scene, camera, worldOctree, game } from './world.js';

let enemy = null;
let mixer = null;

// add enemy model
new GLTFLoader().load('ANMS_HorrorMaidenMoveWalkJitteryForward.glb', (gltf) => {
  enemy = gltf.scene;
  enemy.position.set(22.44, 0, -0.86); // CHANGE LATER
  enemy.traverse((obj) => obj.castShadow = true);
  scene.add(enemy);

  if (gltf.animations.length) {
    mixer = new THREE.AnimationMixer(enemy);
    mixer.clipAction(gltf.animations[0]).play();
    mixer.update(0); // show the first animation frame instead of a T-pose
  }
});

// check if the player can see the enemy
const frustum = new THREE.Frustum();
const viewMatrix = new THREE.Matrix4();
const enemyBox = new THREE.Box3();
const ray = new THREE.Ray();
const enemyChest = new THREE.Vector3();

function isSeen() {
  // check enemy on screen
  camera.updateMatrixWorld();
  viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(viewMatrix);
  enemyBox.setFromObject(enemy);
  if (!frustum.intersectsBox(enemyBox)) return false;

  // check the wall blocking enemy
  enemyChest.set(enemy.position.x, enemy.position.y + 1.2, enemy.position.z);
  ray.origin.copy(camera.position);
  ray.direction.subVectors(enemyChest, camera.position).normalize();

  const hit = worldOctree.rayIntersect(ray);
  const distanceToEnemy = camera.position.distanceTo(enemyChest);
  return !(hit && hit.distance < distanceToEnemy);
}

// check house collision
const enemyCapsule = new Capsule(new THREE.Vector3(), new THREE.Vector3(), 0.35);

function collideWithHouse() {
  enemyCapsule.start.set(enemy.position.x, enemy.position.y + 0.4, enemy.position.z);
  enemyCapsule.end.set(enemy.position.x, enemy.position.y + 1.6, enemy.position.z);

  const result = worldOctree.capsuleIntersect(enemyCapsule);
  if (result) {
    enemy.position.x += result.normal.x * result.depth;
    enemy.position.z += result.normal.z * result.depth;
  }
}

// footstep sfx CHANGE LATER
const footsteps = new Audio('ES_Footsteps.mp3');
footsteps.loop = true;
const hearDistance = 50; // CHANGE LATER

const enemySpeed = 3; // units per second CHANGE LATER
const direction = new THREE.Vector3();

// teleport when stuck on a wall
const teleportSpots = [
  [22.44, 0, -0.86],  // enemy spawn
  [5.44, 0, 31.64],   // near candle
  [4.85, 0, -4.71],   // near pot
  [-11.02, 0, -0.51], // near radio
];
let stuckTime = 0;
const lastPosition = new THREE.Vector3();
const forward = new THREE.Vector3();
const toSpot = new THREE.Vector3();

function teleport() {
  // only use spots behind the player and not too close
  camera.getWorldDirection(forward);
  const options = teleportSpots.filter(([x, , z]) => {
    toSpot.set(x - camera.position.x, 0, z - camera.position.z);
    return toSpot.length() > 4 && toSpot.dot(forward) < 0;
  });
  if (!options.length) return;

  const [x, y, z] = options[Math.floor(Math.random() * options.length)];
  enemy.position.set(x, y, z);
  lastPosition.copy(enemy.position);
  stuckTime = 0;
}

// game over condition
let caught = false;

function catchPlayer() {
  caught = true;
  footsteps.pause();
  const message = document.createElement('div');
  message.textContent = 'She caught you';
  message.style.cssText = 'position:fixed; top:50%; left:50%; transform:translate(-50%, -50%); color:red; font:48px "Special Elite", monospace; text-shadow:0 2px 8px black; z-index:10;';
  document.body.appendChild(message);
  //setTimeout(() => location.reload(), 1000); // setting a timeout to reload the page for 1 second CHANGE LATER
}

export function updateEnemy(dt) {
  if (!enemy || caught) return;

  // wait until the game starts
  if (!game.started) return;

  // stop when the game ended
  if (game.ended) {
    footsteps.pause();
    return;
  }

  // catch the player
  direction.set(camera.position.x - enemy.position.x, 0, camera.position.z - enemy.position.z);
  const distance = direction.length();
  if (distance < 1) {
    catchPlayer();
    return;
  }

  // footsteps get louder
  footsteps.volume = THREE.MathUtils.clamp(1 - distance / hearDistance, 0, 1);

  // freeze when the player is looking
  if (isSeen()) {
    footsteps.pause();
    return;
  }

  // footsteps play
  if (footsteps.paused) footsteps.play().catch(() => {});

  // update animation
  if (mixer) mixer.update(dt);

  // walk toward the player
  direction.normalize();
  enemy.position.addScaledVector(direction, enemySpeed * dt);
  collideWithHouse();

  // check if she's stuck
  const moved = enemy.position.distanceTo(lastPosition);
  lastPosition.copy(enemy.position);
  if (moved < enemySpeed * dt * 0.3) stuckTime += dt;
  else stuckTime = 0;
  if (stuckTime > 2) teleport();

  enemy.lookAt(camera.position.x, enemy.position.y, camera.position.z);
}