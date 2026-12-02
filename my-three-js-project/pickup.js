import * as THREE from 'three';
import { scene, camera, items, outlinePass, solidBoxes, game } from './world.js';
import { showLetter } from './ui.js';

// Game mechanics: pick up 3 objects

const pickables = [...items];
const range = 2.5;
const raycaster = new THREE.Raycaster();
raycaster.far = range;
const screenCenter = new THREE.Vector2(0, 0);
let lookedAt = null;

// items.json data
let itemData = [];
fetch('items.json')
  .then((response) => response.json())
  .then((data) => itemData = data);

// show dialogue text when picking up
const noteText = document.createElement('div');
noteText.style.cssText = 'position:fixed; bottom:60px; left:50%; transform:translateX(-50%); color:white; font:20px "Special Elite", monospace; text-align:center; text-shadow:0 2px 8px black; display:none; pointer-events:none;';
document.body.appendChild(noteText);
let noteTimer;

function showNote(text) {
  noteText.textContent = text;
  noteText.style.display = 'block';
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => noteText.style.display = 'none', 4000);
}

// pickup sfx
const pickupSound = new Audio('ES_Pickup.mp3');

// pickup UI
const pickupText = document.createElement('div');
pickupText.textContent = 'Press E to pick up';
pickupText.style.cssText = 'position:fixed; transform:translate(-50%, -100%); color:white; font:16px "Special Elite", monospace; text-shadow:0 2px 8px black; display:none; pointer-events:none;';
document.body.appendChild(pickupText);
const textPosition = new THREE.Vector3();

// progress UI
const total = pickables.length;
const progress = document.createElement('div');
progress.id = 'progress';
progress.style.cssText = 'position:fixed; top:20px; left:20px; color:white; font:20px "Special Elite", monospace; text-shadow:0 2px 8px black; display:none;';
document.body.appendChild(progress);

function updateProgress() {
  progress.textContent = `Items: ${total - pickables.length}/${total}`;
}
updateProgress();

// item indicator
const indicator = document.createElement('div');
indicator.style.cssText = 'position:fixed; top:20px; left:50%; transform:translateX(-50%); color:white; font:18px "Special Elite", monospace; text-shadow:0 2px 8px black; text-align:center; display:none; pointer-events:none;';
const arrow = document.createElement('div');
arrow.textContent = '▲';
arrow.style.cssText = 'font-size:28px;';
const arrowText = document.createElement('div');
indicator.append(arrow, arrowText);
document.body.appendChild(indicator);
const lookDirection = new THREE.Vector3();

function updateIndicator() {
  if (!game.started || game.ended || !pickables.length) {
    indicator.style.display = 'none';
    return;
  }

  // find the nearest item
  let nearest = null;
  let nearestDistance = Infinity;
  for (const item of pickables) {
    const distance = camera.position.distanceTo(item.position);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = item;
    }
  }

  // turn the arrow toward it
  camera.getWorldDirection(lookDirection);
  const lookAngle = Math.atan2(lookDirection.x, lookDirection.z);
  const itemAngle = Math.atan2(nearest.position.x - camera.position.x, nearest.position.z - camera.position.z);
  arrow.style.transform = `rotate(${lookAngle - itemAngle}rad)`;

  // name and distance
  const data = itemData[items.indexOf(nearest)];
  arrowText.textContent = `${data ? data.name : 'Item'} · ${Math.round(nearestDistance)}m`;
  indicator.style.display = 'block';
}

// glow every part
function setGlow(item, color) {
  item.traverse((obj) => {
    if (obj.material && obj.material.emissive) obj.material.emissive.setHex(color);
  });
}

// game end
function endGame() {
  showLetter();
}

addEventListener('keydown', (e) => {
  if (e.code !== 'KeyE' || !lookedAt) return;

  // remove obj after press E
  scene.remove(lookedAt);
  const data = itemData[items.indexOf(lookedAt)];
  if (data) showNote(data.note);
  pickupSound.currentTime = 0;
  pickupSound.play();
  if (lookedAt.userData.box) solidBoxes.splice(solidBoxes.indexOf(lookedAt.userData.box), 1);
  pickables.splice(pickables.indexOf(lookedAt), 1);
  lookedAt = null;

  if (pickables.length === 0) endGame();
  updateProgress();
});

export function updatePickup() {
  // outline items nearby
  const nearby = pickables.filter((item) => camera.position.distanceTo(item.position) < range);
  outlinePass.selectedObjects = nearby;

  // remove glow from the last item
  if (lookedAt) setGlow(lookedAt, 0x000000);

  // find which item the player is looking at
  raycaster.setFromCamera(screenCenter, camera);
  const hit = raycaster.intersectObjects(nearby)[0];
  let target = hit ? hit.object : null;
  while (target && !items.includes(target)) target = target.parent;
  lookedAt = target;

  // show white glow
  if (lookedAt) setGlow(lookedAt, 0x666666);

  // show text UI
  if (lookedAt) {
    const data = itemData[items.indexOf(lookedAt)];
    pickupText.textContent = data ? `Press E to pick up ${data.name}` : 'Press E to pick up';
    textPosition.copy(lookedAt.position);
    textPosition.y += 0.5;
    textPosition.project(camera);
    pickupText.style.left = (textPosition.x + 1) / 2 * innerWidth + 'px';
    pickupText.style.top = (1 - textPosition.y) / 2 * innerHeight + 'px';
    pickupText.style.display = 'block';
  } else {
    pickupText.style.display = 'none';
  }

  // point to the nearest item
  updateIndicator();
}