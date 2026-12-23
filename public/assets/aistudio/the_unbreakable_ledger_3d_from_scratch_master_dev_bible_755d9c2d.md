# *The Unbreakable Ledger* (3D) — From-Scratch Master Build Bible

> **Zero-to-Playable 3D Stealth-Thriller & Investigative Game**  
> Built from scratch with **Vite + Three.js + Web Audio API + Vanilla ES Modules** (zero heavy frameworks required, runs smoothly in any modern browser at 60 FPS).

---

## 0. Project Overview & Vertical Slice Goal

You are building **Nava-Sima (The Glass Frontier)** — a rain-slicked, near-future Bengaluru corridor where **4,000K LED streetlamps** double as a city-wide surveillance grid.

### Player Fantasy
Play as **Kavya**, a policy auditor investigating the disappearance of **Ananya** along the Harohalli–Bidadi corridor. Walk through reactive pools of surgical white light, duck behind corrugated blue municipal tin fencing, toggle **Audit Vision** to expose hidden **110W BESCOM power-draw trails**, smash the optical thumb-scanner at **Node 412** before **Prashanth Nair** can force a biometric clear, raid the **Plot 9-E** bunker to yank the UPS power cable, and flip the **42-node Sakshi ledger** to crimson before the **09:00 AM Sovereign Bond Signing**.

### Target Controls
| Key | Action |
| :--- | :--- |
| `W A S D` | Move relative to camera |
| `Mouse` (Pointer Lock) | Over-the-shoulder camera look & flashlight aim |
| `Shift` | Sprint (faster, louder lamp response) |
| `C` / `Ctrl` | Crouch (hide behind tin fencing, hedges, concrete pipes) |
| `F` | Toggle Flashlight (reveals dragged thumb smear & dark cabling) |
| `Tab` | Toggle **Audit Vision** (exposes 110W energy trails & hex telemetry) |
| `E` | Interact (inspect kiosk, hit panic bar, yank UPS cable, collect NVMe sleds) |
| `Space` | Dodge / Laptop Smash QTE |
| `Esc` | Release pointer lock / Pause |

---

## 1. Quickstart: From Empty Folder to Running 3D Engine

Run these commands in your terminal:

```bash
mkdir the-unbreakable-ledger-3d
cd the-unbreakable-ledger-3d
npm init -y
npm install three vite
```

Update `package.json` scripts:
```json
{
  "name": "the-unbreakable-ledger-3d",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "three": "^0.170.0",
    "vite": "^6.0.0"
  }
}
```

### Complete Folder Architecture
```text
the-unbreakable-ledger-3d/
├── index.html
├── src/
│   ├── main.js                   # Entry point & game loop orchestrator
│   ├── core/
│   │   ├── GameState.js          # Single source of truth (chapter, timers, flags)
│   │   ├── SakshiLedger.js       # 42-node quorum math & Clause 11(c) failover engine
│   │   ├── AudioEngine.js        # Procedural rain, Sakshi chime, SUV hum, siren
│   │   └── InputManager.js       # Pointer lock, keyboard, edge-triggered keys
│   ├── world/
│   │   ├── WorldBuilder.js       # Nava-Sima boulevard, Sector 4 post, blue tin, Plot 9-E
│   │   ├── StreetLamp.js         # Reactive 40W amber -> 110W 4000K white SpotLight
│   │   ├── RainSystem.js         # GPU-friendly falling rain particles
│   │   └── CollisionSystem.js    # Lightweight AABB collider registry
│   ├── player/
│   │   ├── KavyaController.js    # Character mesh, movement, crouch, flashlight
│   │   └── CameraRig.js          # Smooth third-person over-the-shoulder rig
│   ├── entities/
│   │   ├── KioskNode412.js       # Status ring, panic bar, shatterable quartz pad
│   │   ├── PatrolSUV.js          # Nair's white SUV, sweeping headlights, RF jammer
│   │   └── ServerRack.js         # Plot 9-E purge countdown & orange UPS power cable
│   └── ui/
│       ├── HUD.js                # Signal bars, lamp wattage, quorum bar, prompts
│       └── TerminalOverlay.js    # Raw hex ledger log & NODE_ZERO_ESCROW viewer
└── styles.css
```

---

## 2. Core HTML & CSS Shell

### `index.html`
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>The Unbreakable Ledger — 3D</title>
  <link rel="stylesheet" href="/styles.css" />
</head>
<body>
  <canvas id="game-canvas"></canvas>

  <!-- Minimal Diegetic HUD -->
  <div id="hud">
    <div id="top-left">
      <div class="pill"><span class="dot green" id="ledger-dot"></span> SAKSHI: <strong id="quorum-text">22/42 CLOUD</strong></div>
      <div class="pill">LAMP GRID: <strong id="watt-text">40W</strong></div>
      <div class="pill">RF SIGNAL: <strong id="signal-text">████ 100%</strong></div>
    </div>
    <div id="top-right">
      <div class="pill" id="objective-box">OBJECTIVE: Walk to Node 412 along the blue tin corridor</div>
      <div class="pill danger hidden" id="timer-box">LOCKDOWN: <strong id="timer-text">90.0s</strong></div>
    </div>
    <div id="center-prompt" class="hidden">[E] INTERACT</div>
    <div id="audit-badge" class="hidden">AUDIT VISION // BESCOM 110W TRACE ACTIVE</div>
  </div>

  <!-- Start Screen -->
  <div id="start-overlay">
    <h1>THE UNBREAKABLE LEDGER</h1>
    <p>NAVA-SIMA // SECTOR 4 // 11:15 PM</p>
    <p class="sub">WASD Move • Mouse Look • F Flashlight • Tab Audit Vision • E Interact • C Crouch</p>
    <button id="start-btn">ENTER CORRIDOR</button>
  </div>

  <script type="module" src="/src/main.js"></script>
</body>
</html>
```

### `styles.css`
```css
* { box-sizing: border-box; margin: 0; padding: 0; }
body, html { width: 100%; height: 100%; overflow: hidden; background: #070a0f; font-family: 'Courier New', monospace; color: #e2e8f0; }
#game-canvas { display: block; width: 100vw; height: 100vh; }

#hud { position: fixed; inset: 0; pointer-events: none; padding: 16px; display: flex; flex-direction: column; justify-content: space-between; }
#top-left, #top-right { display: flex; flex-direction: column; gap: 8px; }
#top-right { position: absolute; top: 16px; right: 16px; align-items: flex-end; }
.pill { background: rgba(7, 12, 20, 0.72); border: 1px solid rgba(148, 163, 184, 0.28); padding: 6px 12px; font-size: 12px; letter-spacing: 0.08em; backdrop-filter: blur(6px); }
.pill.danger { border-color: #ef4444; color: #fca5a5; }
.dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; }
.dot.green { background: #10b981; box-shadow: 0 0 8px #10b981; }
.dot.red { background: #ef4444; box-shadow: 0 0 10px #ef4444; }

#center-prompt { position: fixed; bottom: 18%; left: 50%; transform: translateX(-50%); background: rgba(0, 0, 0, 0.85); border: 1px solid #38bdf8; color: #7dd3fc; padding: 8px 16px; font-size: 13px; letter-spacing: 0.1em; }
#audit-badge { position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); background: rgba(16, 185, 129, 0.15); border: 1px solid #10b981; color: #6ee7b7; padding: 6px 14px; font-size: 12px; }
.hidden { display: none !important; }

#start-overlay { position: fixed; inset: 0; background: radial-gradient(circle at center, rgba(15,23,42,0.85), rgba(2,6,23,0.98)); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; z-index: 20; text-align: center; }
#start-overlay h1 { font-size: clamp(28px, 4vw, 48px); letter-spacing: 0.18em; color: #f8fafc; }
#start-overlay .sub { font-size: 12px; color: #94a3b8; margin-top: 8px; }
#start-btn { margin-top: 18px; padding: 12px 28px; background: #10b981; color: #022c22; border: none; font-family: inherit; font-weight: bold; letter-spacing: 0.14em; cursor: pointer; }
#start-btn:hover { background: #34d399; }
```

---

## 3. Core Systems (State, Quorum Ledger, Input, Audio)

### `src/core/GameState.js`
```js
export const GamePhase = {
  INVESTIGATE_CORRIDOR: 'INVESTIGATE_CORRIDOR', // Walk to Node 412
  INSPECT_NODE_412: 'INSPECT_NODE_412',         // Inspect thumb smear + Nair arrives
  PANIC_LOCKDOWN: 'PANIC_LOCKDOWN',             // 90s timer, smash scanner
  TRACE_PLOT_9E: 'TRACE_PLOT_9E',               // Follow 110W Audit Vision trail
  RAID_SERVER_RACK: 'RAID_SERVER_RACK',         // Yank orange UPS cable before 100% purge
  QUORUM_FINALE: 'QUORUM_FINALE',               // Flip rural nodes & lock crimson block
  VICTORY: 'VICTORY',
};

export class GameState {
  constructor() {
    this.phase = GamePhase.INVESTIGATE_CORRIDOR;
    this.auditVision = false;
    this.flashlightOn = true;
    this.signalStrength = 100;     // Drops near Nair's RF jammer SUV
    this.currentLampWattage = 40;  // 40W idle, 110W active
    this.lockdownTimer = 90.0;
    this.purgeProgress = 0.0;      // 0 -> 100 inside Plot 9-E
    this.hasSmearClue = false;
    this.scannerSmashed = false;
    this.cablePulled = false;
    this.nvmeCollected = false;
    this.honestNodes = 18;         // Start: Hegde holds 22 via Clause 11(c)
  }

  getObjectiveText() {
    switch (this.phase) {
      case GamePhase.INVESTIGATE_CORRIDOR:
        return 'Walk east to Node 412 behind the blue tin corridor [Tab: Audit Vision]';
      case GamePhase.INSPECT_NODE_412:
        return 'Inspect Node 412 optical scanner [E] — watch for approaching SUV';
      case GamePhase.PANIC_LOCKDOWN:
        return 'Press [E] to hit Panic Bar, then [Space] to smash scanner!';
      case GamePhase.TRACE_PLOT_9E:
        return 'Follow the glowing 110W trail [Tab] north to Plot 9-E Pump House';
      case GamePhase.RAID_SERVER_RACK:
        return 'Yank the orange UPS power cable [E] before purge hits 100%!';
      case GamePhase.QUORUM_FINALE:
        return 'Press [E] at the NVMe sled to broadcast Block 0xE71C to 42 nodes';
      case GamePhase.VICTORY:
        return 'QUORUM LOCKED (26/42). BLOCK 0xE71C IMMUTABLE — CRIMSON LOCK.';
      default:
        return '';
    }
  }
}
```

### `src/core/SakshiLedger.js`
Models the **42-node consensus** and **Clause 11(c)** managed-hosting failover from the novel.
```js
export class SakshiLedger {
  constructor() {
    this.totalNodes = 42;
    this.quorumNeeded = 22;
    this.blockHash = '0x9F4A...';
    this.status = 'GREEN'; // GREEN | AMBER | CRIMSON_LOCKED
    this.localKeyNodes = new Set(); // Nodes 19, 24, 31, 37
  }

  activateLocalKey(nodeId) {
    this.localKeyNodes.add(nodeId);
  }

  getVotesForBreach() {
    // Base 18 honest institutions (High Court, Women's Commission, Universities)
    // + 4 rural trustees (Tumakuru 19, Mandya 24, Kolar 31, Chikkaballapur 37)
    return 18 + this.localKeyNodes.size;
  }

  isLockedCrimson() {
    return this.getVotesForBreach() >= this.quorumNeeded;
  }
}
```

### `src/core/InputManager.js`
```js
export class InputManager {
  constructor(domElement) {
    this.keys = new Set();
    this.justPressed = new Set();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.locked = false;

    window.addEventListener('keydown', (e) => {
      if (!this.keys.has(e.code)) this.justPressed.add(e.code);
      this.keys.add(e.code);
      if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === domElement;
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
  }

  consume(code) {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  flushMouse() {
    const out = { dx: this.mouseDX, dy: this.mouseDY };
    this.mouseDX = 0;
    this.mouseDY = 0;
    return out;
  }

  endFrame() {
    this.justPressed.clear();
  }
}
```

### `src/core/AudioEngine.js`
Procedural Web Audio API soundscape (zero external MP3 files required).
```js
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.started = false;
  }

  init() {
    if (this.started) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.started = true;
    this.startRain();
  }

  startRain() {
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.25;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 950;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.08;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start();
  }

  playSakshiChime(freq = 880) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.5, this.ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.65);
  }

  playGlassSmash() {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(55, this.ctx.currentTime + 0.22);
    gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.26);
  }
}
```

---

## 4. World, Reactive Streetlamps & Collisions

### `src/world/CollisionSystem.js`
```js
import * as THREE from 'three';

export class CollisionSystem {
  constructor() {
    this.boxes = [];
  }

  addBoxFromMesh(mesh) {
    mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh);
    this.boxes.push(box);
  }

  resolveCircle(pos, radius) {
    for (const box of this.boxes) {
      const closestX = Math.max(box.min.x, Math.min(pos.x, box.max.x));
      const closestZ = Math.max(box.min.z, Math.min(pos.z, box.max.z));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.0001;
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      }
    }
  }
}
```

### `src/world/StreetLamp.js`
The signature mechanic: **40W warm amber → 110W surgical 4,000K white**.
```js
import * as THREE from 'three';

export class StreetLamp {
  constructor(scene, x, z, isTraceNode = false) {
    this.pos = new THREE.Vector3(x, 0, z);
    this.wattage = 40;
    this.isTraceNode = isTraceNode;

    // Pole & Arm
    const mat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 7, 8), mat);
    pole.position.set(x, 3.5, z);
    scene.add(pole);

    this.headMat = new THREE.MeshStandardMaterial({
      color: 0xffb347,
      emissive: 0xffb347,
      emissiveIntensity: 1.5,
    });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.45), this.headMat);
    head.position.set(x, 7.0, z);
    scene.add(head);

    // Reactive SpotLight
    this.light = new THREE.SpotLight(0xffb347, 18, 26, Math.PI / 3.4, 0.65, 1.3);
    this.light.position.set(x, 6.9, z);
    this.light.target.position.set(x, 0, z);
    scene.add(this.light, this.light.target);

    // Audit Vision ring (only visible when Tab is pressed)
    const ringGeo = new THREE.RingGeometry(0.7, 1.05, 24);
    this.auditRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: isTraceNode ? 0xf59e0b : 0x10b981,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.auditRing.rotation.x = -Math.PI / 2;
    this.auditRing.position.set(x, 0.06, z);
    this.auditRing.visible = false;
    scene.add(this.auditRing);
  }

  update(playerPos, auditVision, dt) {
    const dist = Math.hypot(playerPos.x - this.pos.x, playerPos.z - this.pos.z);
    const detected = dist < 7.0;

    const targetColor = new THREE.Color(detected ? 0xf4f8ff : 0xffb347);
    const targetIntensity = detected ? 58 : 18;
    const targetWatt = detected ? 110 : 40;

    this.light.color.lerp(targetColor, dt * 6);
    this.headMat.color.copy(this.light.color);
    this.headMat.emissive.copy(this.light.color);
    this.light.intensity = THREE.MathUtils.lerp(this.light.intensity, targetIntensity, dt * 6);
    this.wattage = THREE.MathUtils.lerp(this.wattage, targetWatt, dt * 5);

    this.auditRing.visible = auditVision;
    return { detected, wattage: Math.round(this.wattage) };
  }
}
```

### `src/world/RainSystem.js`
```js
import * as THREE from 'three';

export class RainSystem {
  constructor(scene, count = 1800) {
    this.count = count;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 26;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: 0x94a3b8, size: 0.09, transparent: true, opacity: 0.55 });
    this.points = new THREE.Points(geo, mat);
    scene.add(this.points);
  }

  update(playerPos, dt) {
    const pos = this.points.geometry.attributes.position;
    for (let i = 0; i < this.count; i++) {
      let y = pos.getY(i) - dt * 20;
      if (y < 0) y = 26;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
    this.points.position.set(playerPos.x, 0, playerPos.z);
  }
}
```

---

## 5. Player Controller & Over-the-Shoulder Camera

### `src/player/KavyaController.js`
```js
import * as THREE from 'three';

export class KavyaController {
  constructor(scene, collisionSystem) {
    this.collision = collisionSystem;
    this.group = new THREE.Group();
    this.group.position.set(0, 0, 14);

    // Silhouette mesh (kurta + backpack + head)
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    this.body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.95, 6, 12), bodyMat);
    this.body.position.y = 0.85;
    this.group.add(this.body);

    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.45, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x0f172a })
    );
    bag.position.set(0, 1.0, 0.3);
    this.group.add(bag);

    // Flashlight
    this.flashlight = new THREE.SpotLight(0xe0f2fe, 28, 22, Math.PI / 5.5, 0.55, 1.2);
    this.flashlight.position.set(0, 1.3, -0.2);
    this.flashlight.target.position.set(0, 1.0, -8);
    this.group.add(this.flashlight, this.flashlight.target);

    scene.add(this.group);
    this.yaw = 0;
  }

  getPosition() {
    return this.group.position;
  }

  update(input, cameraYaw, dt, flashlightOn) {
    this.flashlight.visible = flashlightOn;

    const crouching = input.keys.has('KeyC') || input.keys.has('ControlLeft');
    const sprinting = input.keys.has('ShiftLeft') && !crouching;
    const speed = crouching ? 3.2 : sprinting ? 8.8 : 5.4;

    const move = new THREE.Vector3();
    if (input.keys.has('KeyW')) move.z -= 1;
    if (input.keys.has('KeyS')) move.z += 1;
    if (input.keys.has('KeyA')) move.x -= 1;
    if (input.keys.has('KeyD')) move.x += 1;

    if (move.lengthSq() > 0) {
      move.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), cameraYaw);
      this.group.position.addScaledVector(move, speed * dt);
      this.yaw = Math.atan2(-move.x, -move.z);
    }

    // Smooth crouch scale
    const targetScaleY = crouching ? 0.68 : 1.0;
    this.body.scale.y = THREE.MathUtils.lerp(this.body.scale.y, targetScaleY, dt * 10);
    this.group.rotation.y = this.yaw;

    this.collision.resolveCircle(this.group.position, 0.42);
  }
}
```

### `src/player/CameraRig.js`
```js
import * as THREE from 'three';

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.yaw = 0;
    this.pitch = 0.25;
  }

  update(targetPos, mouseDelta, dt) {
    this.yaw -= mouseDelta.dx * 0.0028;
    this.pitch = Math.max(-0.25, Math.min(0.85, this.pitch + mouseDelta.dy * 0.0022));

    const dist = 5.4;
    const offset = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch) * dist,
      2.2 + Math.sin(this.pitch) * dist * 0.7,
      Math.cos(this.yaw) * Math.cos(this.pitch) * dist
    );
    const desired = targetPos.clone().add(offset);
    this.camera.position.lerp(desired, Math.min(1, dt * 10));
    this.camera.lookAt(targetPos.x, targetPos.y + 1.35, targetPos.z);
  }
}
```

---

## 6. Signature Story Entities (Node 412, Nair's SUV, Plot 9-E)

### `src/entities/KioskNode412.js`
```js
import * as THREE from 'three';

export class KioskNode412 {
  constructor(scene, x, z) {
    this.pos = new THREE.Vector3(x, 0, z);
    this.alarmActive = false;
    this.smashed = false;

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.85, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.3 })
    );
    body.position.set(x, 0.925, z);
    scene.add(body);

    // Status Ring
    this.ringMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.2,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 10, 28), this.ringMat);
    ring.position.set(x, 1.5, z + 0.3);
    scene.add(ring);

    // Red Panic Bar
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.12, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d })
    );
    bar.position.set(x, 1.1, z + 0.32);
    scene.add(bar);

    this.alarmLight = new THREE.PointLight(0x38bdf8, 8, 12);
    this.alarmLight.position.set(x, 1.5, z + 0.8);
    scene.add(this.alarmLight);
  }

  triggerCrimson() {
    this.alarmActive = true;
    this.ringMat.color.setHex(0xef4444);
    this.ringMat.emissive.setHex(0xef4444);
    this.alarmLight.color.setHex(0xef4444);
    this.alarmLight.intensity = 28;
  }

  update(dt, time) {
    if (this.alarmActive) {
      const pulse = 18 + Math.sin(time * 12) * 12;
      this.alarmLight.intensity = pulse;
      this.ringMat.emissiveIntensity = 1.5 + Math.sin(time * 12) * 1.2;
    }
  }
}
```

### `src/entities/ServerRack.js`
Plot 9-E bunker rack with the **orange UPS master power cable**.
```js
import * as THREE from 'three';

export class ServerRack {
  constructor(scene, x, z) {
    this.pos = new THREE.Vector3(x, 0, z);
    this.powered = true;

    const cabinet = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 2.5, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.4 })
    );
    cabinet.position.set(x, 1.25, z);
    scene.add(cabinet);

    this.ledMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.0,
    });
    const screen = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 0.05), this.ledMat);
    screen.position.set(x, 1.8, z + 0.56);
    scene.add(screen);

    // Pullable orange UPS cable
    this.cable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.8 })
    );
    this.cable.position.set(x + 0.9, 0.6, z);
    scene.add(this.cable);
  }

  yankCable() {
    this.powered = false;
    this.ledMat.color.setHex(0x111827);
    this.ledMat.emissiveIntensity = 0;
    this.cable.rotation.z = Math.PI / 2.4;
    this.cable.position.y = 0.25;
  }
}
```

---

## 7. Main Entry Point (`src/main.js`)

Ties the entire vertical slice together into a runnable game loop:
```js
import * as THREE from 'three';
import { GameState, GamePhase } from './core/GameState.js';
import { SakshiLedger } from './core/SakshiLedger.js';
import { InputManager } from './core/InputManager.js';
import { AudioEngine } from './core/AudioEngine.js';
import { CollisionSystem } from './world/CollisionSystem.js';
import { StreetLamp } from './world/StreetLamp.js';
import { RainSystem } from './world/RainSystem.js';
import { KavyaController } from './player/KavyaController.js';
import { CameraRig } from './player/CameraRig.js';
import { KioskNode412 } from './entities/KioskNode412.js';
import { ServerRack } from './entities/ServerRack.js';

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x060b12);
scene.fog = new THREE.FogExp2(0x060b12, 0.022);

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 140);
const hemi = new THREE.HemisphereLight(0x334155, 0x090d16, 0.45);
scene.add(hemi);

const state = new GameState();
const ledger = new SakshiLedger();
const input = new InputManager(canvas);
const audio = new AudioEngine();
const collisions = new CollisionSystem();

// Ground: wet granite boulevard + red-mud north track
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(140, 140),
  new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.22, metalness: 0.35 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Corrugated Blue Tin Hoarding near Node 412
const blueTin = new THREE.Mesh(
  new THREE.BoxGeometry(14, 2.6, 0.25),
  new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.6 })
);
blueTin.position.set(14, 1.3, -2.5);
scene.add(blueTin);
collisions.addBoxFromMesh(blueTin);

// Reactive Streetlamps (Corridor + Service Spine 7 trace)
const lamps = [
  new StreetLamp(scene, 0, 8),
  new StreetLamp(scene, 0, -2),
  new StreetLamp(scene, 10, -2),
  new StreetLamp(scene, 18, -2, true),
  new StreetLamp(scene, 18, -14, true),
  new StreetLamp(scene, 18, -26, true),
];

const kiosk = new KioskNode412(scene, 16, -1.2);
const serverRack = new ServerRack(scene, 18, -34);
const rain = new RainSystem(scene);
const kavya = new KavyaController(scene, collisions);
const camRig = new CameraRig(camera);

// UI Refs
const uiObj = document.getElementById('objective-box');
const uiWatt = document.getElementById('watt-text');
const uiQuorum = document.getElementById('quorum-text');
const uiDot = document.getElementById('ledger-dot');
const uiPrompt = document.getElementById('center-prompt');
const uiAudit = document.getElementById('audit-badge');
const uiTimerBox = document.getElementById('timer-box');
const uiTimer = document.getElementById('timer-text');

document.getElementById('start-btn').addEventListener('click', () => {
  document.getElementById('start-overlay').classList.add('hidden');
  audio.init();
  canvas.requestPointerLock();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  if (input.consume('Tab')) state.auditVision = !state.auditVision;
  if (input.consume('KeyF')) state.flashlightOn = !state.flashlightOn;

  const mouse = input.flushMouse();
  kavya.update(input, camRig.yaw, dt, state.flashlightOn);
  camRig.update(kavya.getPosition(), mouse, dt);
  rain.update(kavya.getPosition(), dt);

  let maxWatt = 40;
  for (const lamp of lamps) {
    const res = lamp.update(kavya.getPosition(), state.auditVision, dt);
    if (res.wattage > maxWatt) maxWatt = res.wattage;
  }
  state.currentLampWattage = maxWatt;

  // Interactions
  const distKiosk = kavya.getPosition().distanceTo(kiosk.pos);
  const distRack = kavya.getPosition().distanceTo(serverRack.pos);
  let promptText = '';

  if (distKiosk < 3.4 && state.phase === GamePhase.INVESTIGATE_CORRIDOR) {
    promptText = '[E] INSPECT NODE 412 / HIT PANIC BAR';
    if (input.consume('KeyE')) {
      kiosk.triggerCrimson();
      audio.playSakshiChime(920);
      state.phase = GamePhase.PANIC_LOCKDOWN;
      uiTimerBox.classList.remove('hidden');
    }
  } else if (state.phase === GamePhase.PANIC_LOCKDOWN) {
    state.lockdownTimer = Math.max(0, state.lockdownTimer - dt);
    uiTimer.textContent = `${state.lockdownTimer.toFixed(1)}s`;
    promptText = '[SPACE] SMASH OPTICAL SCANNER';
    if (input.consume('Space')) {
      audio.playGlassSmash();
      state.scannerSmashed = true;
      state.phase = GamePhase.TRACE_PLOT_9E;
    }
  } else if (distRack < 3.5 && serverRack.powered && state.phase === GamePhase.TRACE_PLOT_9E) {
    promptText = '[E] YANK ORANGE UPS POWER CABLE';
    if (input.consume('KeyE')) {
      serverRack.yankCable();
      audio.playGlassSmash();
      ledger.activateLocalKey(19);
      ledger.activateLocalKey(24);
      ledger.activateLocalKey(31);
      ledger.activateLocalKey(37);
      state.phase = GamePhase.VICTORY;
      uiDot.className = 'dot red';
      uiQuorum.textContent = `${ledger.getVotesForBreach()}/42 CRIMSON LOCK`;
      audio.playSakshiChime(660);
    }
  }

  kiosk.update(dt, elapsed);

  // Update HUD
  uiObj.textContent = state.getObjectiveText();
  uiWatt.textContent = `${state.currentLampWattage}W`;
  uiAudit.classList.toggle('hidden', !state.auditVision);
  uiPrompt.classList.toggle('hidden', !promptText);
  if (promptText) uiPrompt.textContent = promptText;

  input.endFrame();
  renderer.render(scene, camera);
}

loop();
```

---

## 8. Polish & Next-Level Expansion Checklist

Once the base build runs with `npm run dev`, layer these upgrades in order:
1. **UnrealBloomPass (`three/examples/jsm/postprocessing/UnrealBloomPass.js`)** — Gives the 4,000K white streetlamps and screaming crimson Node 412 ring a true rain-drenched neon halo.
2. **Patrol SUV Entity** — Animate Prashanth Nair's white Directorate SUV gliding around the bend with volumetric twin headlights; drop `state.signalStrength` from `100%` to `0%` whenever Kavya enters a 14m RF jammer radius.
3. **Wet Granite Reflections** — Add a subtle noise normal map (`roughnessMap`) to the ground plane so streetlamps stretch into cinematic reflections across the rain.
4. **Plot 9-E Concrete Bunker** — Add four concrete walls, a chain-link fence, stacked drainage pipes, and a ticking `44% -> 100%` purge bar visible on the dual server monitors.
5. **Dual-Layer Finale** — Add a cinematic Vidhana Soudha monitor wall that snaps from emerald green to blinding crimson when `ledger.isLockedCrimson()` returns `true`.