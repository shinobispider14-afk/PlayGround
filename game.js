import * as THREE from 'three';

const mount = document.getElementById('game-canvas');
const loading = document.getElementById('loading');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101a28);
scene.fog = new THREE.FogExp2(0x101a28, 0.0046);
const camera = new THREE.PerspectiveCamera(57, innerWidth / innerHeight, 0.1, 950);
camera.position.set(0, 4.1, 9.8);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
mount.appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0x9ab9d4, 0x171923, 1.25);
scene.add(hemi);
const moonlight = new THREE.DirectionalLight(0xb7d0e9, 2.0);
moonlight.position.set(-22, 38, 24);
moonlight.castShadow = true;
moonlight.shadow.mapSize.set(1024, 1024);
moonlight.shadow.camera.left = -38; moonlight.shadow.camera.right = 38;
moonlight.shadow.camera.top = 38; moonlight.shadow.camera.bottom = -38;
scene.add(moonlight);
const warmGlow = new THREE.PointLight(0xff805c, 34, 58, 2);
warmGlow.position.set(7, 7, -18); scene.add(warmGlow);

const world = new THREE.Group(); scene.add(world);
const car = new THREE.Group(); scene.add(car);
const cityChunks = [];
const roadWidth = 18;
const chunkLength = 90;
let elapsed = 0, distance = 0, speed = 118, steer = 0, carX = 0, boost = 1, started = false;
const keys = new Set();
const touch = { left: false, right: false, gas: false, boost: false };

function mat(color, roughness = 0.7, metalness = 0, extra = {}) {
  const Material = Object.hasOwn(extra, 'clearcoat') ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  return new Material({ color, roughness, metalness, ...extra });
}
function box(parent, w, h, d, material, x, y, z, cast = false, receive = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z); mesh.castShadow = cast; mesh.receiveShadow = receive; parent.add(mesh); return mesh;
}
function cylinder(parent, r1, r2, length, material, x, y, z, rx = 0, ry = 0, rz = 0, sides = 16) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, length, sides), material);
  mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); mesh.castShadow = true; parent.add(mesh); return mesh;
}

function makeCar() {
  // A hand-built, track-inspired red grand tourer with detailed body, glass and wheels.
  const red = mat(0xc9272f, 0.22, 0.72, { clearcoat: 1, clearcoatRoughness: 0.13 });
  const brightRed = mat(0xe33339, 0.2, 0.58, { clearcoat: 1 });
  const black = mat(0x10161d, 0.34, 0.32);
  const rubber = mat(0x090b0e, 0.86, 0.02);
  const glass = mat(0x142330, 0.17, 0.46, { transparent: true, opacity: 0.92 });
  const chrome = mat(0xb9c6cc, 0.19, 0.88);
  const led = new THREE.MeshStandardMaterial({ color: 0xe8f5ff, emissive: 0xb9e5ff, emissiveIntensity: 2.1, roughness: 0.18 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xff5245, emissive: 0xff170b, emissiveIntensity: 1.8 });

  box(car, 2.04, 0.47, 4.22, red, 0, 0.68, 0, true);
  box(car, 1.9, 0.27, 1.45, brightRed, 0, 0.91, -1.32, true);
  box(car, 1.82, 0.22, 1.04, red, 0, 0.89, 1.35, true);
  // Curved shoulders and low nose create the silhouette of an exotic coupe.
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), brightRed);
  nose.scale.set(0.91, 0.24, 0.77); nose.position.set(0, 0.85, -1.88); nose.castShadow = true; car.add(nose);
  const rearDeck = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), red);
  rearDeck.scale.set(0.91, 0.24, 0.75); rearDeck.position.set(0, 0.85, 1.68); rearDeck.castShadow = true; car.add(rearDeck);
  // Cabin and panoramic smoked glass.
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.69, 1.62), glass);
  cabin.position.set(0, 1.22, 0.08); cabin.castShadow = true; car.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.19, 0.12, 0.86), red);
  roof.position.set(0, 1.59, 0.18); roof.castShadow = true; car.add(roof);
  // Hood center spine and lower splitter.
  box(car, 0.075, 0.025, 1.28, mat(0xf05a54, 0.26, 0.6), 0, 1.055, -1.33);
  box(car, 1.91, 0.105, 0.29, black, 0, 0.48, -2.03);
  box(car, 1.98, 0.08, 0.18, mat(0x090d12, 0.35, 0.5), 0, 0.47, 2.02);
  // Front horseshoe-like grille and inset mesh.
  const grille = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), black);
  grille.scale.set(0.29, 0.22, 0.035); grille.position.set(0, 0.69, -2.11); car.add(grille);
  box(car, 0.035, 0.23, 0.02, chrome, 0, 0.7, -2.15);
  // LED headlamps, tail lamps, mirrors and polished trim.
  for (const side of [-1, 1]) {
    const lamp = box(car, 0.47, 0.075, 0.035, led, side * 0.64, 0.99, -1.93);
    lamp.rotation.z = side * -0.05;
    box(car, 0.53, 0.07, 0.04, tail, side * 0.63, 0.99, 2.045);
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), red);
    mirror.scale.set(1, 0.58, 0.72); mirror.position.set(side * 0.88, 1.25, -0.45); car.add(mirror);
    // Side sill / sculpted lower edge.
    box(car, 0.09, 0.19, 2.25, black, side * 0.99, 0.54, 0.02, true);
    box(car, 0.09, 0.08, 1.8, brightRed, side * 1.03, 0.71, 0.04, true);
  }
  // Four machined wheels with tire sidewalls, spokes and brake discs.
  const wheels = [];
  for (const side of [-1, 1]) for (const z of [-1.34, 1.34]) {
    const wheel = new THREE.Group(); wheel.position.set(side * 0.99, 0.48, z); car.add(wheel); wheels.push(wheel);
    cylinder(wheel, 0.45, 0.45, 0.32, rubber, 0, 0, 0, 0, 0, Math.PI / 2, 24);
    cylinder(wheel, 0.282, 0.282, 0.337, chrome, side * 0.012, 0, 0, 0, 0, Math.PI / 2, 24);
    cylinder(wheel, 0.235, 0.235, 0.35, black, side * 0.018, 0, 0, 0, 0, Math.PI / 2, 24);
    cylinder(wheel, 0.07, 0.07, 0.36, brightRed, side * 0.02, 0, 0, 0, 0, Math.PI / 2, 16);
    // spoke rays on both visible hub faces
    for (let k = 0; k < 10; k++) {
      const a = k * Math.PI / 5;
      const spoke = box(wheel, 0.028, 0.3, 0.025, chrome, side * 0.205, Math.sin(a) * 0.14, Math.cos(a) * 0.14);
      spoke.rotation.x = -a;
    }
  }
  // Rear diffuser, subtle wheel arch brows, mirrors and a soft contact shadow.
  box(car, 1.42, 0.1, 0.35, black, 0, 0.47, 2.06);
  for (let i = -2; i <= 2; i++) box(car, 0.045, 0.16, 0.28, chrome, i * 0.23, 0.42, 2.08);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.65, 32), new THREE.MeshBasicMaterial({ color: 0x04080c, transparent: true, opacity: 0.48, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.scale.set(1, 1.55, 1); shadow.position.y = 0.07; car.add(shadow);
  car.userData.wheels = wheels;
  car.position.set(0, 0, 0);
  return car;
}
makeCar();

function makeWindowTexture(seed) {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const base = ['#172333', '#1a2736', '#202a37', '#161e2b'][seed % 4];
  ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 512);
  // Repeating lit and unlit office windows, with subtle mullions.
  for (let y = 9; y < 506; y += 28) for (let x = 9; x < 252; x += 25) {
    const lit = ((x * 7 + y * 13 + seed * 41) % 17) < 5;
    ctx.fillStyle = lit ? ((x + y + seed) % 3 ? '#d29269' : '#7fa2ae') : '#263746';
    ctx.fillRect(x, y, 15, 17);
    if (lit) { ctx.fillStyle = 'rgba(255,199,143,.15)'; ctx.fillRect(x + 2, y + 2, 11, 2); }
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = 4; return texture;
}
const asphalt = mat(0x20262c, 0.93, 0.02);
const sidewalk = mat(0x454b50, 0.9, 0.02);
const curbMat = mat(0x747678, 0.8, 0.05);
const lineWhite = new THREE.MeshBasicMaterial({ color: 0xc8c5b5 });
const lineAmber = new THREE.MeshBasicMaterial({ color: 0xd89a53 });
const buildingMaterials = Array.from({ length: 12 }, (_, i) => {
  const facade = new THREE.MeshStandardMaterial({ map: makeWindowTexture(i), color: 0xc4d1dc, roughness: 0.78, metalness: 0.08 });
  const side = mat([0x283644, 0x303c48, 0x252f3b, 0x35414b][i % 4], 0.88, 0.08);
  return [side, side, side, side, facade, facade];
});
const trunkMat = mat(0x554b45, 0.95);
const leafMats = [mat(0x233d3c, 0.9), mat(0x314843, 0.9), mat(0x26413f, 0.9)];
const lampMat = new THREE.MeshStandardMaterial({ color: 0xffd09a, emissive: 0xffa65d, emissiveIntensity: 1.4 });

function addStreetLamp(group, x, z, side) {
  const pole = mat(0x434950, 0.38, 0.72);
  cylinder(group, 0.075, 0.09, 6.3, pole, x, 3.15, z, 0, 0, 0, 8);
  const arm = box(group, 1.7, 0.075, 0.09, pole, x - side * 0.74, 6.18, z);
  arm.rotation.y = side * 0.03;
  const head = box(group, 0.52, 0.11, 0.32, lampMat, x - side * 1.48, 6.1, z);
  const glow = new THREE.PointLight(0xffa762, 7, 15, 2.1); glow.position.set(x - side * 1.4, 5.8, z); group.add(glow);
  return head;
}

function addBuilding(group, side, z, seed) {
  const height = 13 + ((seed * 17) % 8) + (seed % 4) * 2.4;
  const width = 7 + (seed % 3) * 2;
  const depth = 7 + ((seed * 3) % 3) * 2;
  const x = side * (14.5 + (seed % 2) * 3.1);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), buildingMaterials[seed % buildingMaterials.length]);
  mesh.position.set(x, height / 2 - 0.15, z); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  // Crown ledges and slim lit roof caps turn the skyline into a recognizable city.
  const trim = mat(seed % 2 ? 0x58636a : 0x394752, 0.42, 0.56);
  box(group, width + 0.28, 0.23, depth + 0.26, trim, x, height - 0.15, z);
  if (seed % 3 === 0) {
    box(group, width * 0.46, 1.25, depth * 0.48, buildingMaterials[(seed + 4) % buildingMaterials.length][0], x, height + 0.58, z);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf0755f }));
    beacon.position.set(x, height + 1.25, z); group.add(beacon);
  }
  if (seed % 4 === 1) {
    const sign = box(group, 0.14, 2.7, 1.5, new THREE.MeshBasicMaterial({ color: seed % 2 ? 0x9f5651 : 0x426c83 }), x - side * (width / 2 + 0.1), height * 0.64, z + depth * 0.15);
    sign.material.transparent = true; sign.material.opacity = 0.55;
  }
}

function makeChunk(index) {
  const group = new THREE.Group(); group.position.z = -index * chunkLength;
  // Three lanes each direction: asphalt, shoulders, curbs and reflective lane marks.
  box(group, roadWidth, 0.18, chunkLength + 0.3, asphalt, 0, -0.12, 0, false, true);
  for (const side of [-1, 1]) {
    box(group, 2.25, 0.2, chunkLength, sidewalk, side * 10.12, -0.08, 0);
    box(group, 0.18, 0.25, chunkLength, curbMat, side * 9.08, -0.01, 0);
    box(group, 0.08, 0.12, chunkLength, mat(0xb1aaa0, 0.8), side * 11.18, -0.03, 0);
    // Drain covers and small reflective shoulder studs.
    for (let j = 0; j < 6; j++) {
      const z = 36 - j * 15;
      box(group, 0.36, 0.015, 0.7, mat(0x777c7e, 0.92), side * 8.7, -0.018, z);
      for (const laneX of [4.48, -4.48]) {
        const stud = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.12), new THREE.MeshBasicMaterial({ color: 0xb5c5c6 }));
        stud.position.set(laneX + side * 0.08, -0.012, z - 5); group.add(stud);
      }
    }
    // Facades start close to the sidewalks; varying footprints avoid a repeated wall.
    addBuilding(group, side, 31, index * 11 + 1);
    addBuilding(group, side, 4, index * 11 + 2);
    addBuilding(group, side, -24, index * 11 + 3);
    addBuilding(group, side, -52, index * 11 + 4);
    // Street furniture and glowing sodium lamps.
    for (const z of [34, 4, -26]) {
      addStreetLamp(group, side * 9.8, z, side);
      const bollard = cylinder(group, 0.09, 0.12, 0.82, mat(0x52595c, 0.55, 0.6), side * 11.0, 0.39, z - 11, 0, 0, 0, 10);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 7), lampMat); cap.position.set(side * 11, 0.83, z - 11); group.add(cap);
    }
    // Compact ornamental street trees between buildings.
    for (const z of [20, -39]) {
      cylinder(group, 0.17, 0.22, 2.25, trunkMat, side * 12.3, 1.05, z, 0, 0, 0, 8);
      const crown = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), leafMats[Math.abs(index + z + side * 2) % 3]);
      crown.position.set(side * 12.3, 2.65, z); crown.scale.set(0.88, 1.2, 0.82); crown.castShadow = true; group.add(crown);
    }
  }
  // Dashed lane markings and double amber center divider.
  for (let z = 40; z > -45; z -= 10) {
    for (const x of [-4.5, 4.5]) box(group, 0.12, 0.012, 4.6, lineWhite, x, -0.018, z);
    for (const x of [-0.17, 0.17]) box(group, 0.075, 0.014, 5.5, lineAmber, x, -0.012, z);
  }
  cityChunks.push(group); world.add(group);
}

const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 2400), mat(0x151c22, 1));
ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.25, -850); ground.receiveShadow = true; scene.add(ground);
for (let i = 0; i < 5; i++) makeChunk(i);

// A hazy moon, distant urban glow and sparse stars give the road a sense of scale.
const moon = new THREE.Mesh(new THREE.SphereGeometry(5.8, 24, 18), new THREE.MeshBasicMaterial({ color: 0xc8d5db }));
moon.position.set(48, 43, -270); scene.add(moon);
const moonGlow = new THREE.PointLight(0x8eb0c5, 90, 230, 1.7); moonGlow.position.set(43, 37, -260); scene.add(moonGlow);
const starGeometry = new THREE.BufferGeometry();
const starPositions = [];
for (let i = 0; i < 280; i++) {
  const x = (Math.random() - 0.5) * 520, y = 24 + Math.random() * 110, z = -80 - Math.random() * 520;
  starPositions.push(x, y, z);
}
starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
scene.add(new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xc7d4df, size: 0.38, transparent: true, opacity: 0.66, sizeAttenuation: true })));

// Headlight beams are attached to the body; lamps stay visible even on a dark display.
for (const side of [-1, 1]) {
  const spot = new THREE.SpotLight(0xd7ebff, 72, 45, 0.28, 0.68, 1.3);
  spot.position.set(side * 0.62, 0.82, -1.95);
  const target = new THREE.Object3D(); target.position.set(side * 0.8, 0.1, -22);
  car.add(spot, target); spot.target = target;
}

const speedValue = document.getElementById('speed-value');
const speedFill = document.getElementById('speed-fill');
const boostFill = document.getElementById('boost-fill');
const boostLabel = document.getElementById('boost-label');
const gearValue = document.getElementById('gear-value');
const distanceValue = document.getElementById('distance-value');
const speedStatus = document.getElementById('speed-status');
const missionCard = document.getElementById('mission-card');
const toast = document.getElementById('toast');
let toastTimer = 0;
function showToast(text) {
  toast.textContent = text; toast.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2100);
}

function beginDrive() {
  started = true; missionCard.classList.add('dismissed');
  document.getElementById('controls-hint').style.opacity = '0.7';
  showToast('NIGHT CITY / NO LIMITS');
}
document.getElementById('drive-button').addEventListener('click', beginDrive);

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  keys.add(key);
  if (key === 'enter' && !started) beginDrive();
  if (key === 'p') { started = !started; showToast(started ? 'DRIVE RESUMED' : 'DRIVE PAUSED'); }
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); Object.keys(touch).forEach(k => touch[k] = false); });
for (const button of document.querySelectorAll('[data-control]')) {
  const control = button.dataset.control;
  const down = (event) => { event.preventDefault(); touch[control] = true; button.setPointerCapture?.(event.pointerId); };
  const up = (event) => { event.preventDefault(); touch[control] = false; };
  button.addEventListener('pointerdown', down);
  button.addEventListener('pointerup', up);
  button.addEventListener('pointercancel', up);
  button.addEventListener('lostpointercapture', up);
}

let audioContext = null, engineOsc = null, engineGain = null, soundEnabled = false;
const soundButton = document.getElementById('sound-toggle');
soundButton.addEventListener('click', async () => {
  soundEnabled = !soundEnabled;
  document.getElementById('sound-state').textContent = soundEnabled ? 'ON' : 'OFF';
  if (soundEnabled) {
    try {
      audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
      await audioContext.resume();
      if (!engineOsc) {
        engineOsc = audioContext.createOscillator(); engineGain = audioContext.createGain();
        const filter = audioContext.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 240;
        engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 72; engineGain.gain.value = 0;
        engineOsc.connect(filter).connect(engineGain).connect(audioContext.destination); engineOsc.start();
      }
    } catch (_) { soundEnabled = false; document.getElementById('sound-state').textContent = 'OFF'; }
  }
  showToast(soundEnabled ? 'ENGINE AUDIO ENABLED' : 'ENGINE AUDIO MUTED');
});

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05); lastTime = now;
  elapsed += dt;
  const left = keys.has('a') || keys.has('arrowleft') || touch.left;
  const right = keys.has('d') || keys.has('arrowright') || touch.right;
  const gas = keys.has('w') || keys.has('arrowup') || touch.gas;
  const brake = keys.has('s') || keys.has('arrowdown');
  const boosting = (keys.has(' ') || touch.boost) && boost > 0.015 && started;
  if (started) {
    const desiredSteer = (right ? 1 : 0) - (left ? 1 : 0);
    steer += (desiredSteer - steer) * Math.min(1, dt * 4.8);
    carX += steer * dt * (2.8 + speed / 58);
    carX = THREE.MathUtils.clamp(carX, -8.3, 8.3);
    const targetSpeed = gas ? 258 : 118;
    speed += (targetSpeed - speed) * dt * (gas ? 0.23 : 0.10);
    if (brake) speed = Math.max(0, speed - dt * 110);
    if (boosting) { speed = Math.min(320, speed + dt * 48); boost = Math.max(0, boost - dt * 0.36); }
    else boost = Math.min(1, boost + dt * 0.075);
    if (Math.abs(carX) > 7.25) speed = Math.max(48, speed - dt * 43);
    const travel = speed / 3.6 * dt * 0.82;
    world.position.z += travel; distance += travel / 1000;
    for (const chunk of cityChunks) {
      if (chunk.position.z + world.position.z > chunkLength * 1.55) chunk.position.z -= chunkLength * cityChunks.length;
    }
  } else {
    steer *= Math.max(0, 1 - dt * 4);
    speed += (118 - speed) * dt * 0.5;
    boost = Math.min(1, boost + dt * 0.06);
  }
  car.position.x += (carX - car.position.x) * Math.min(1, dt * 4.8);
  car.rotation.z = -steer * 0.055;
  car.rotation.y = -steer * 0.028;
  car.position.y = Math.sin(elapsed * 13) * (started ? 0.012 : 0.004);
  for (const wheel of car.userData.wheels) wheel.rotation.x += speed / 3.6 * dt * 1.6;
  camera.position.x += (car.position.x * 0.52 - camera.position.x) * dt * 1.6;
  camera.position.y = 4.03 + Math.sin(elapsed * 2.1) * 0.025;
  camera.lookAt(car.position.x * 0.22, 0.9, -8.8);
  warmGlow.intensity = 28 + Math.sin(elapsed * 0.8) * 4;
  const roundedSpeed = Math.round(speed);
  speedValue.textContent = String(roundedSpeed);
  speedFill.style.width = `${Math.min(100, speed / 3.2)}%`;
  boostFill.style.width = `${boost * 100}%`;
  boostLabel.textContent = boost > 0.98 ? 'READY' : boosting ? 'ACTIVE' : `${Math.round(boost * 100)}%`;
  gearValue.textContent = String(Math.max(1, Math.min(8, Math.ceil(speed / 39))));
  distanceValue.textContent = `${distance.toFixed(1)} KM`;
  speedStatus.textContent = Math.abs(carX) > 7.25 ? 'OFF ROAD' : boosting ? 'BOOST' : gas ? 'PUSHING' : 'CRUISING';
  if (engineOsc && engineGain) {
    engineOsc.frequency.setTargetAtTime(52 + speed * 0.73, audioContext.currentTime, 0.08);
    engineGain.gain.setTargetAtTime(soundEnabled ? 0.035 + speed / 12000 : 0, audioContext.currentTime, 0.12);
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = innerWidth < 600 ? 62 : 57;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
  renderer.setSize(innerWidth, innerHeight);
});

renderer.compile(scene, camera);
loading.classList.add('hidden');
setTimeout(() => loading.remove(), 750);
