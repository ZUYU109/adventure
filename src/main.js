import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import "./styles.css";
const base = import.meta.env.BASE_URL;
const canvas = document.querySelector("#view");
const hud = document.querySelector("#hud");
const promptEl = document.querySelector("#prompt");
const objIndex = document.querySelector("#obj-index");
const objLine = document.querySelector("#obj-line");
const meterBar = document.querySelector("#meter-bar");
const filmSlots = [...document.querySelectorAll("#film .slot")];
const lookEl = document.querySelector("#look");
const lookImg = document.querySelector("#look-img");
const lookCap = document.querySelector("#look-cap");
const endFilm = document.querySelector("#end-film");
const titleEl = document.querySelector("#title");
const endEl = document.querySelector("#end");
const touchEl = document.querySelector("#touch");
const playBtn = document.querySelector("#play");
const coarse = window.matchMedia("(pointer: coarse)").matches;
const narrow = window.matchMedia("(max-width: 820px)");
function wantsTouch() {
  return coarse || narrow.matches;
}
if (wantsTouch()) document.body.classList.add("touch");
playBtn.disabled = true;
playBtn.textContent = "加载模型";
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#100e0c");
scene.fog = new THREE.Fog("#100e0c", 14, 58);
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 120);
scene.add(new THREE.HemisphereLight("#b7c6d8", "#4a342c", 1.35));
const moon = new THREE.DirectionalLight("#e4ebf6", 2.1);
moon.position.set(-14, 24, 10);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
moon.shadow.camera.near = 1;
moon.shadow.camera.far = 70;
moon.shadow.camera.left = -28;
moon.shadow.camera.right = 28;
moon.shadow.camera.top = 28;
moon.shadow.camera.bottom = -28;
scene.add(moon);
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(180, 180),
  new THREE.MeshStandardMaterial({ color: "#1c1916", roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(8.2, 86),
  new THREE.MeshStandardMaterial({ color: "#141210", roughness: 0.86, metalness: 0.04 })
);
road.rotation.x = -Math.PI / 2;
road.position.set(0, 0.02, -16);
road.receiveShadow = true;
scene.add(road);
const sideMat = new THREE.MeshStandardMaterial({ color: "#2a2622", roughness: 0.95 });
[-1, 1].forEach((side) => {
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 86), sideMat);
  walk.rotation.x = -Math.PI / 2;
  walk.position.set(side * 5.6, 0.025, -16);
  walk.receiveShadow = true;
  scene.add(walk);
});
for (let i = 0; i < 14; i += 1) {
  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.02, 1.1),
    new THREE.MeshStandardMaterial({ color: "#3a342c" })
  );
  dash.position.set(0, 0.04, 16 - i * 5);
  scene.add(dash);
}
const moonMesh = new THREE.Mesh(
  new THREE.SphereGeometry(1.6, 24, 24),
  new THREE.MeshBasicMaterial({ color: "#f4efe4" })
);
moonMesh.position.set(-24, 22, -18);
scene.add(moonMesh);
const lamps = [];
function addLamp(x, z) {
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.07, 3.3, 8),
    new THREE.MeshStandardMaterial({ color: "#3a342e", metalness: 0.5, roughness: 0.4 })
  );
  pole.position.set(x, 1.65, z);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 12, 12),
    new THREE.MeshBasicMaterial({ color: "#ffe0bf" })
  );
  bulb.position.set(x, 3.35, z);
  scene.add(pole, bulb);
  const light = new THREE.PointLight("#ffc89a", 28, 14, 2);
  light.position.set(x, 3.3, z);
  scene.add(light);
  lamps.push(light);
}
for (let z = 16; z >= -44; z -= 10) {
  addLamp(-3.55, z);
  addLamp(3.55, z);
}
const solids = [];
const loader = new GLTFLoader();
const actors = [];
let player = null;
let her = null;
function loadGLB(url) {
  return new Promise((resolve, reject) => {
    loader.load(url, resolve, undefined, reject);
  });
}
function fitModel(model, height) {
  model.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(model);
  const sizeY = Math.max(0.001, box.max.y - box.min.y);
  model.scale.multiplyScalar(height / sizeY);
  model.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(model);
  model.position.y -= box.min.y;
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  model.position.x -= cx;
  model.position.z -= cz;
  model.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(model);
  const width = box.max.x - box.min.x;
  if (width > 9) {
    const extra = 9 / width;
    model.scale.multiplyScalar(extra);
    model.position.multiplyScalar(extra);
    model.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(model);
    model.position.y -= box.min.y;
  }
}
function makeActor(gltf, height) {
  const model = gltf.scene;
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    obj.frustumCulled = false;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat || mat.name !== "Skin") continue;
      mat.color.set("#f7eee8");
      mat.emissive.set("#6a5348");
      mat.emissiveIntensity = 0.22;
    }
  });
  model.rotation.y = Math.PI;
  fitModel(model, height);
  const group = new THREE.Group();
  group.add(model);
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of gltf.animations) {
    const cleaned = clip.clone();
    cleaned.tracks = cleaned.tracks.filter((track) => {
      const [node, prop] = track.name.split(".");
      if (prop !== "position") return true;
      const bone = node.toLowerCase();
      return !(bone.includes("hip") || bone === "root" || bone.includes("armature"));
    });
    actions[clip.name] = mixer.clipAction(cleaned);
  }
  const idle = actions.Idle;
  if (idle) idle.play();
  return { group, mixer, actions, current: idle ? "Idle" : "" };
}
function fadeTo(actor, name) {
  if (!actor.actions[name]) name = name === "Run" ? "Walk" : "Idle";
  if (!actor.actions[name] || actor.current === name) return;
  const next = actor.actions[name];
  const prev = actor.actions[actor.current];
  next.reset().fadeIn(0.18).play();
  if (prev) prev.fadeOut(0.18);
  actor.current = name;
}
function placeBuilding(template, height, side, z) {
  const model = template.clone(true);
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
  });
  fitModel(model, height);
  const measured = new THREE.Box3().setFromObject(model);
  const width = measured.max.x - measured.min.x;
  const holder = new THREE.Group();
  holder.add(model);
  holder.position.set(side * (4.15 + width / 2), 0, z);
  if (side > 0) holder.rotation.y = Math.PI;
  scene.add(holder);
  const world = new THREE.Box3().setFromObject(holder);
  solids.push({
    minX: world.min.x,
    maxX: world.max.x,
    minZ: world.min.z,
    maxZ: world.max.z,
  });
}
const posts = new THREE.MeshStandardMaterial({ color: "#4a4038", roughness: 0.6 });
[-1.3, 1.5].forEach((x) => {
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6, 0.16), posts);
  post.position.set(x, 1.3, -50.2);
  post.castShadow = true;
  scene.add(post);
});
const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.16, 0.16), posts);
lintel.position.set(0.1, 2.6, -50.2);
scene.add(lintel);
solids.push({ minX: -4, maxX: 4, minZ: -51.2, maxZ: -49.5 });
const photoFiles = ["cover.jpg", "01.jpg", "21.jpg"];
const photoNotes = ["还是这两张。", "这天你在笑。", "这张我也带上了。"];
const photoSpots = [
  [-1.35, 9],
  [2.2, -12],
  [-1.15, -28],
];
const textureLoader = new THREE.TextureLoader();
const frameMat = new THREE.MeshStandardMaterial({ color: "#f7f1ea", roughness: 0.7 });
const photos = photoSpots.map(([x, z], index) => {
  const tex = textureLoader.load(`${base}photos/${photoFiles[index]}`);
  tex.colorSpace = THREE.SRGBColorSpace;
  const frame = new THREE.Group();
  const backing = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.34, 0.04), frameMat);
  backing.position.z = -0.02;
  const picture = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 1.22),
    new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.55, roughness: 0.45 })
  );
  picture.position.z = 0.01;
  frame.add(backing, picture);
  frame.position.set(x, 1.45, z);
  frame.userData = {
    baseY: 1.45,
    phase: index * 1.7,
    got: false,
    index,
    src: `${base}photos/${photoFiles[index]}`,
    line: photoNotes[index],
  };
  scene.add(frame);
  const glow = new THREE.PointLight("#f8c8dc", 4, 4.5, 2);
  glow.position.set(x, 1.3, z);
  scene.add(glow);
  frame.userData.glow = glow;
  return frame;
});
const herLight = new THREE.PointLight("#f8c8dc", 18, 14, 2);
herLight.position.set(0.2, 2.1, -48);
scene.add(herLight);
const beacon = new THREE.Group();
const beam = new THREE.Mesh(
  new THREE.CylinderGeometry(0.09, 0.09, 4.2, 8),
  new THREE.MeshBasicMaterial({ color: "#f3c6d4", transparent: true, opacity: 0.34, depthWrite: false })
);
beam.position.y = 4.6;
const ring = new THREE.Mesh(
  new THREE.RingGeometry(0.45, 0.62, 28),
  new THREE.MeshBasicMaterial({ color: "#f3c6d4", transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.08;
beacon.add(beam, ring);
beacon.visible = false;
scene.add(beacon);
function addBlock(x, z, w, h, d) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: h > 1 ? "#6a4e3c" : "#8a6450", roughness: 0.86 })
  );
  mesh.position.set(x, h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  solids.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
}
addBlock(-2.55, -1.2, 1.7, 1.1, 0.85);
addBlock(-0.85, -1.2, 1.55, 0.72, 0.85);
addBlock(0.7, -1.2, 1.45, 1.25, 0.85);
const keys = {};
const virtual = { x: 0, y: 0 };
const stick = document.querySelector("#stick");
const knob = stick.querySelector("span");
let yaw = 0;
let camPitch = 0.15;
let velX = 0;
let velZ = 0;
let feet = 0;
let vy = 0;
let mode = "title";
let got = 0;
let looking = null;
let talkLatch = false;
let audioCtx = null;
let lookId = null;
let jumpQueued = false;
let talkQueued = false;
let lookReadyAt = 0;
const clock = new THREE.Clock();
const radius = 0.42;
window.addEventListener("keydown", (event) => {
  keys[event.code] = true;
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) event.preventDefault();
});
window.addEventListener("keyup", (event) => {
  keys[event.code] = false;
});
document.addEventListener("mousemove", (event) => {
  if (document.pointerLockElement !== canvas || mode !== "play") return;
  if (performance.now() < lookReadyAt) return;
  yaw -= event.movementX * 0.0022;
  camPitch -= event.movementY * 0.002;
  camPitch = THREE.MathUtils.clamp(camPitch, -0.45, 0.7);
});
document.querySelector("#play").addEventListener("click", start);
document.querySelector("#again").addEventListener("click", () => {
  reset();
  start();
});
function start() {
  if (!player) return;
  try {
    audioCtx = audioCtx || new AudioContext();
    audioCtx.resume();
  } catch (err) { /* sound is optional */ }
  lookReadyAt = performance.now() + 500;
  mode = "play";
  titleEl.hidden = true;
  endEl.hidden = true;
  lookEl.hidden = true;
  hud.hidden = false;
  if (wantsTouch()) {
    document.body.classList.add("touch");
    touchEl.hidden = false;
  } else {
    try { canvas.requestPointerLock(); } catch (err) { /* click still starts the walk */ }
  }
}
function snapCamera() {
  const dist = 4.6;
  camera.position.set(
    player.position.x + Math.sin(yaw) * dist,
    1.7 + camPitch + feet,
    player.position.z + Math.cos(yaw) * dist
  );
  camera.lookAt(player.position.x, 1.2 + feet, player.position.z);
}
function reset() {
  player.visible = true;
  player.position.set(0, 0, 18);
  yaw = 0;
  camPitch = 0.15;
  velX = 0;
  velZ = 0;
  feet = 0;
  vy = 0;
  got = 0;
  looking = null;
  talkLatch = false;
  lookEl.hidden = true;
  photos.forEach((frame) => {
    frame.userData.got = false;
    frame.visible = true;
    frame.userData.glow.intensity = 4;
  });
  her.rotation.y = Math.PI;
  her.position.y = 0;
  for (const key of Object.keys(keys)) keys[key] = false;
  virtual.x = 0;
  virtual.y = 0;
  knob.style.transform = "translate(0, 0)";
  updateObjective();
  setPrompt("", "");
  snapCamera();
}
const goals = [
  "先去看第一张照片",
  "绕过箱子，还有一张",
  "最后一张在前面",
  "她在路的尽头",
];
function updateObjective() {
  objIndex.textContent = got === 3 ? "到了" : String(got + 1).padStart(2, "0");
  objLine.textContent = goals[got];
  meterBar.style.width = `${(got / 3) * 100}%`;
  filmSlots.forEach((slot, index) => {
    const frame = photos[index];
    if (frame.userData.got) {
      slot.classList.add("filled");
      slot.style.backgroundImage = `url("${frame.userData.src}")`;
    } else {
      slot.classList.remove("filled");
      slot.style.backgroundImage = "";
    }
  });
}
function setPrompt(key, label) {
  if (!label) {
    promptEl.hidden = true;
    promptEl.innerHTML = "";
    return;
  }
  promptEl.hidden = false;
  promptEl.innerHTML = key ? `<kbd>${key}</kbd><span>${label}</span>` : `<span>${label}</span>`;
}
function talkPressed() {
  const down = Boolean(keys.KeyE || talkQueued);
  talkQueued = false;
  if (down && !talkLatch) {
    talkLatch = true;
    return true;
  }
  if (!down) talkLatch = false;
  return false;
}
function chime(freq) {
  try {
    const ctx = audioCtx || (audioCtx = new AudioContext());
    if (ctx.state === "suspended") ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  } catch (err) { /* sound is optional */ }
}
function openLook(frame) {
  mode = "look";
  looking = frame;
  lookImg.src = frame.userData.src;
  lookCap.textContent = frame.userData.line;
  lookEl.hidden = false;
  setPrompt("", "");
  fadeTo(actors[0], "Idle");
}
function keepLook() {
  if (!looking) return;
  looking.userData.got = true;
  looking.visible = false;
  looking.userData.glow.intensity = 0;
  got += 1;
  looking = null;
  lookEl.hidden = true;
  mode = "play";
  updateObjective();
  chime(got === 3 ? 659 : 523);
}
document.querySelector("#look-keep").addEventListener("click", keepLook);
function lightStreet(dt) {
  const reach = [2, -16, -34, -52][got];
  for (const light of lamps) {
    const on = light.position.z >= reach;
    light.intensity = THREE.MathUtils.damp(light.intensity, on ? 28 : 1.2, 1.6, dt);
  }
  herLight.intensity = THREE.MathUtils.damp(herLight.intensity, got === 3 ? 26 : 4, 1.4, dt);
}
function placeBeacon() {
  const next = photos.find((frame) => !frame.userData.got);
  const target = next ? next.position : her.position;
  beacon.position.set(target.x, 0, target.z);
  const pulse = 1 + Math.sin(clock.elapsedTime * 3) * 0.16;
  ring.scale.setScalar(pulse);
  beacon.visible = true;
}
function blocked(x, z) {
  if (Math.abs(x) > 16 || z > 24 || z < -54) return true;
  return solids.some((solid) => x > solid.minX - radius && x < solid.maxX + radius && z > solid.minZ - radius && z < solid.maxZ + radius);
}
function finish() {
  mode = "end";
  if (document.pointerLockElement) document.exitPointerLock();
  hud.hidden = true;
  touchEl.hidden = true;
  lookEl.hidden = true;
  beacon.visible = false;
  endEl.hidden = false;
  endFilm.innerHTML = photos.map((frame) => `<img src="${frame.userData.src}" alt="">`).join("");
  player.visible = false;
  chime(784);
  const dx = player.position.x - her.position.x;
  const dz = player.position.z - her.position.z;
  her.rotation.y = Math.atan2(-dx, -dz);
}
const stickRadius = 48;
function moveStick(clientX, clientY) {
  const rect = stick.getBoundingClientRect();
  const dx = clientX - (rect.left + rect.width / 2);
  const dy = clientY - (rect.top + rect.height / 2);
  const mag = Math.hypot(dx, dy) || 1;
  const reach = Math.min(stickRadius, mag);
  const nx = (dx / mag) * reach;
  const ny = (dy / mag) * reach;
  knob.style.transform = `translate(${nx}px, ${ny}px)`;
  virtual.x = nx / stickRadius;
  virtual.y = -ny / stickRadius;
}
function releaseStick() {
  virtual.x = 0;
  virtual.y = 0;
  knob.style.transform = "translate(0, 0)";
}
stick.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  try { stick.setPointerCapture(event.pointerId); } catch (err) { /* synthetic press still moves */ }
  stick.dataset.pid = String(event.pointerId);
  moveStick(event.clientX, event.clientY);
});
stick.addEventListener("pointermove", (event) => {
  if (stick.dataset.pid !== String(event.pointerId)) return;
  moveStick(event.clientX, event.clientY);
});
function endStick(event) {
  if (stick.dataset.pid !== String(event.pointerId)) return;
  delete stick.dataset.pid;
  releaseStick();
}
stick.addEventListener("pointerup", endStick);
stick.addEventListener("pointercancel", endStick);
canvas.addEventListener("pointerdown", (event) => {
  if (!wantsTouch() || mode !== "play" || event.clientX < window.innerWidth * 0.45) return;
  lookId = event.pointerId;
});
canvas.addEventListener("pointermove", (event) => {
  if (event.pointerId !== lookId || mode !== "play") return;
  yaw -= event.movementX * 0.005;
  camPitch -= event.movementY * 0.004;
  camPitch = THREE.MathUtils.clamp(camPitch, -0.45, 0.7);
});
canvas.addEventListener("pointerup", (event) => {
  if (event.pointerId === lookId) lookId = null;
});
document.querySelector("#btn-jump").addEventListener("pointerdown", (event) => {
  event.preventDefault();
  jumpQueued = true;
});
document.querySelector("#btn-talk").addEventListener("pointerdown", (event) => {
  event.preventDefault();
  talkQueued = true;
});
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
function playCamera(dt) {
  let dist = 4.6;
  const behindX = Math.sin(yaw);
  const behindZ = Math.cos(yaw);
  while (dist > 2.2 && blocked(player.position.x + behindX * dist, player.position.z + behindZ * dist)) dist -= 0.4;
  const desired = new THREE.Vector3(
    player.position.x + behindX * dist,
    1.7 + camPitch + feet,
    player.position.z + behindZ * dist
  );
  const moving = velX * velX + velZ * velZ > 0.4;
  if (moving) desired.y += Math.sin(clock.elapsedTime * 11) * 0.03;
  camera.position.lerp(desired, 1 - Math.exp(-8 * dt));
  camera.lookAt(player.position.x, 1.2 + feet, player.position.z);
}
function updatePlay(dt) {
  let mx = 0;
  let mz = 0;
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  if (keys.KeyW || keys.ArrowUp) { mx += forwardX; mz += forwardZ; }
  if (keys.KeyS || keys.ArrowDown) { mx -= forwardX; mz -= forwardZ; }
  if (keys.KeyD || keys.ArrowRight) { mx += rightX; mz += rightZ; }
  if (keys.KeyA || keys.ArrowLeft) { mx -= rightX; mz -= rightZ; }
  mx += rightX * virtual.x + forwardX * virtual.y;
  mz += rightZ * virtual.x + forwardZ * virtual.y;
  const mag = Math.hypot(mx, mz);
  const sprint = keys.ShiftLeft || keys.ShiftRight;
  if (mag > 0) {
    mx = (mx / mag) * (sprint ? 7.4 : 4.5);
    mz = (mz / mag) * (sprint ? 7.4 : 4.5);
  }
  velX = THREE.MathUtils.damp(velX, mx, 8, dt);
  velZ = THREE.MathUtils.damp(velZ, mz, 8, dt);
  const nextX = player.position.x + velX * dt;
  const nextZ = player.position.z + velZ * dt;
  if (!blocked(nextX, player.position.z)) player.position.x = nextX;
  else velX = 0;
  if (!blocked(player.position.x, nextZ)) player.position.z = nextZ;
  else velZ = 0;
  const jumping = keys.Space || jumpQueued;
  jumpQueued = false;
  if (jumping && feet <= 0.001) vy = 5.6;
  vy -= 16 * dt;
  feet += vy * dt;
  if (feet <= 0) { feet = 0; vy = 0; }
  player.position.y = feet;
  if (mag > 0) player.rotation.y = yaw;
  fadeTo(actors[0], mag > 0.2 ? (sprint ? "Run" : "Walk") : "Idle");
  let nearFrame = null;
  photos.forEach((frame) => {
    if (frame.userData.got) return;
    frame.position.y = frame.userData.baseY + Math.sin(clock.elapsedTime * 2 + frame.userData.phase) * 0.08;
    frame.rotation.y = Math.sin(clock.elapsedTime * 0.6 + frame.userData.phase) * 0.12;
    const dx = frame.position.x - player.position.x;
    const dz = frame.position.z - player.position.z;
    if (dx * dx + dz * dz < 6.8) nearFrame = frame;
  });
  const dx = her.position.x - player.position.x;
  const dz = her.position.z - player.position.z;
  const near = dx * dx + dz * dz < 7.5;
  if (nearFrame) setPrompt(wantsTouch() ? "" : "E", wantsTouch() ? "点对话，看这张" : "看这张照片");
  else if (near && got < 3) setPrompt("", "先把三张看完");
  else if (near) setPrompt(wantsTouch() ? "" : "E", wantsTouch() ? "点对话" : "和她说话");
  else setPrompt("", "");
  const talk = talkPressed();
  if (talk && nearFrame) openLook(nearFrame);
  else if (talk && near && got === 3) finish();
  playCamera(dt);
}
function updateTitle(dt) {
  const moved = clock.elapsedTime * 0.08;
  const desired = new THREE.Vector3(Math.sin(moved) * 4, 4.8, 24);
  camera.position.lerp(desired, 1 - Math.exp(-2 * dt));
  camera.lookAt(0, 0.6, 12);
}
function updateEnd(dt) {
  const desired = new THREE.Vector3(her.position.x + 2.2, 1.7, her.position.z + 3.4);
  camera.position.lerp(desired, 1 - Math.exp(-2.2 * dt));
  camera.lookAt(her.position.x, 1.35, her.position.z);
}
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  actors.forEach((actor) => actor.mixer.update(dt));
  lightStreet(dt);
  if (mode === "play") {
    updatePlay(dt);
    placeBeacon();
  } else if (mode === "look") {
    beacon.visible = false;
    if (talkPressed()) keepLook();
  } else if (mode === "title") {
    beacon.visible = false;
    updateTitle(dt);
  } else {
    beacon.visible = false;
    updateEnd(dt);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
async function boot() {
  const [maleFile, femaleFile, manifest] = await Promise.all([
    loadGLB(`${base}models/man.glb`),
    loadGLB(`${base}models/woman.glb`),
    fetch(`${base}models/buildings/list.json`).then((response) => response.json()),
  ]);
  const man = makeActor(maleFile, 1.8);
  const woman = makeActor(femaleFile, 1.68);
  actors.push(man, woman);
  player = man.group;
  her = woman.group;
  player.position.set(0, 0, 18);
  her.position.set(0.2, 0, -48);
  her.rotation.y = Math.PI;
  scene.add(player, her);
  const unique = [...new Set(manifest.map((lot) => lot.file))];
  const templates = new Map();
  await Promise.all(unique.map(async (file) => {
    templates.set(file, (await loadGLB(`${base}models/buildings/${file}`)).scene);
  }));
  manifest.forEach((lot) => {
    placeBuilding(templates.get(lot.file), lot.height, lot.side, lot.z);
  });
  playBtn.disabled = false;
  playBtn.textContent = "开始走";
}
updateObjective();
boot().catch((err) => {
  console.error(err);
  playBtn.textContent = "模型没载入";
});
requestAnimationFrame(frame);
