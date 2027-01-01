import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CaseFile, Choice, decide, newCase, records, REDACTION_SECONDS } from './story';
import { AudioEngine } from './AudioEngine';
import { advancePlayer, segmentEntry } from './collision';
import { KavyaRig, KioskNode412, PatrolSUV, ServerRack } from './entities';
import { ParticlePool, RainSystem } from './RainSystem';
import {
  AppScreen,
  DefeatReason,
  GamePhase,
  HudSnapshot,
  LOCKDOWN_DURATION_S,
  PURGE_RATE_PER_SEC,
  PURGE_START_PERCENT,
  RunSummary,
  SakshiLedger,
  computeSignalStrength,
  getObjectiveText,
} from './rules';
import { createProceduralTextures, ProceduralTextures } from './textures';
import { buildNavaSimaWorld, BuiltWorld } from './WorldBuilder';

function isSoftwareRendererString(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createSafeRenderer(canvas: HTMLCanvasElement): {
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
} {
  // Acquire at most ONE context on the real canvas to avoid Mesa/ANGLE llvmpipe
  // `BindToCurrentSequence failed` caused by creating and losing a throwaway probe context.
  const attrs: WebGLContextAttributes = {
    alpha: false,
    antialias: true,
    depth: true,
    stencil: false,
    failIfMajorPerformanceCaveat: false,
    powerPreference: 'default',
    preserveDrawingBuffer: false,
  };

  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  try {
    gl = canvas.getContext('webgl2', attrs);
  } catch {
    gl = null;
  }
  if (!gl) {
    try {
      gl = canvas.getContext('webgl2', { ...attrs, antialias: false });
    } catch {
      gl = null;
    }
  }
  if (!gl) {
    try {
      gl =
        canvas.getContext('webgl', { ...attrs, antialias: false }) ||
        (canvas.getContext('experimental-webgl', { ...attrs, antialias: false }) as WebGLRenderingContext | null);
    } catch {
      gl = null;
    }
  }

  if (gl) {
    const isSoftwareGl = isSoftwareRendererString(gl);
    const renderer = new THREE.WebGLRenderer({
      canvas,
      context: gl,
      antialias: !isSoftwareGl,
      powerPreference: 'default',
    });
    return { renderer, isSoftwareGl };
  }

  // Final fallback: let Three.js attempt default creation on the canvas
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'default',
    failIfMajorPerformanceCaveat: false,
  });
  const isSoftwareGl = isSoftwareRendererString(renderer.getContext());
  return { renderer, isSoftwareGl };
}

// Pre-allocated scratch math helpers (zero GC in animation loop)
const _move = new THREE.Vector3();
const _camOffset = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _burstPos = new THREE.Vector3();
const _tourPos = new THREE.Vector3();
const _tourLook = new THREE.Vector3();

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunEnd: (summary: RunSummary) => void;
  onContextLost: () => void;
}

export class GameEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: GameEngineCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer | null = null;
  private readonly bloomPass: UnrealBloomPass | null = null;
  private readonly textures: ProceduralTextures;
  private readonly world: BuiltWorld;
  private readonly kavya: KavyaRig;
  private readonly kiosk: KioskNode412;
  private readonly suv: PatrolSUV;
  private readonly serverRack: ServerRack;
  private readonly rain: RainSystem;
  private readonly particles: ParticlePool;
  private readonly audio = new AudioEngine();
  private readonly ledger = new SakshiLedger();

  // Simulation state
  private caseFile: CaseFile = newCase();
  private screen: AppScreen = 'title';
  private phase: GamePhase = GamePhase.INVESTIGATE_CORRIDOR;
  private auditVision = false;
  private flashlightOn = true;
  private muted = false;
  private terminalOpen = false;
  private pointerLocked = false;
  private isDragging = false;
  private lastDragX = 0;
  private lastDragY = 0;

  private lockdownTimer = LOCKDOWN_DURATION_S;
  private purgeProgress = PURGE_START_PERCENT;
  private exposure = 0;
  private peakExposure = 0;
  private peakWattage = 40;
  private currentWattage = 40;
  private signalStrength = 100;
  private elapsedTime = 0;
  private totalTime = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private defeatReason: DefeatReason = null;
  private toastText = '';
  private toastTimer = 0;
  private hasSmearClue = false;
  private scannerSmashed = false;
  private cablePulled = false;
  private nvmeCollected = false;

  // Camera rig
  private velocity = { x: 0, z: 0 };
  private camYaw = -Math.PI / 2; // Looking east (+X) behind Kavya toward Node 412
  private camPitch = 0.24;

  // Input state
  private readonly keys = new Set<string>();
  private readonly justPressed = new Set<string>();
  private mouseDX = 0;
  private mouseDY = 0;

  // Loop & lifecycle
  private frameId = 0;
  private isTimeoutFrame = false;
  private disposed = false;
  private lastTs = 0;
  private hudEmitAccum = 0;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: GameEngineCallbacks, autostart: boolean) {
    this.container = container;
    this.callbacks = callbacks;

    const canvas = document.createElement('canvas');
    const { renderer, isSoftwareGl } = createSafeRenderer(canvas);
    this.renderer = renderer;
    this.isSoftwareGl = isSoftwareGl;

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 0.8 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('aria-label', 'The Unbreakable Ledger 3D corridor');
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.appendChild(this.renderer.domElement);

    // Scene & horizon-matched night monsoon fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060b14);
    this.scene.fog = new THREE.FogExp2(0x060b14, 0.022);

    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.1, 160);

    // Studio IBL environment dimmed to midnight balance so asphalt stays rich & dark while wet metal gleams
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.24;
    pmrem.dispose();

    // Warm/cool night lighting rig (no flat white AmbientLight)
    const hemi = new THREE.HemisphereLight(0x2d486e, 0x0d0a08, 0.42);
    this.scene.add(hemi);

    const moonKey = new THREE.DirectionalLight(0x88b0e0, 0.58);
    moonKey.position.set(-22, 34, 18);
    if (!this.isSoftwareGl) {
      moonKey.castShadow = true;
      moonKey.shadow.mapSize.set(1024, 1024);
      moonKey.shadow.camera.left = -35;
      moonKey.shadow.camera.right = 40;
      moonKey.shadow.camera.top = 35;
      moonKey.shadow.camera.bottom = -55;
      moonKey.shadow.bias = -0.0005;
    }
    this.scene.add(moonKey);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.world = buildNavaSimaWorld(this.scene, this.textures, maxAniso);

    this.kavya = new KavyaRig(this.scene, this.textures.contactShadowMap);
    this.kiosk = new KioskNode412(this.scene, 16.0, -1.1, this.textures.contactShadowMap);
    this.suv = new PatrolSUV(this.scene, this.textures.contactShadowMap);
    this.serverRack = new ServerRack(this.scene, 18.5, -34.8, maxAniso);
    this.rain = new RainSystem(this.scene, 820);
    this.particles = new ParticlePool(this.scene, 72);

    this.world.colliders.push(this.kiosk.getCollider());
    this.world.colliders.push(this.serverRack.getCollider());

    // GPU-only subtle UnrealBloomPass for 4,000K lamps & crimson Node 412 glow
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.36, 0.42, 0.88);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind input & resize listeners
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Sync initial state (supports ?autostart=1)
    if (autostart) {
      this.startGame(false);
    } else {
      this.setScreen('title');
      this.positionTitleCamera(0);
    }

    this.emitHud();
    this.lastTs = performance.now();
    this.scheduleNextFrame();
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onCanvasMouseDown);
    dom.addEventListener('webglcontextlost', this.onWebGlContextLost);
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (this.screen === 'decision' || this.screen === 'gameover') return;
    if (this.screen !== 'playing' && (code === 'Tab' || e.target instanceof HTMLButtonElement)) return;
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);

    // Global instant actions on title screen
    if (this.screen === 'title' && (code === 'Enter' || code === 'Space')) {
      this.startGame(true);
      return;
    }

    // Pause / Terminal toggles
    if (code === 'KeyP' || code === 'Escape') {
      if (this.terminalOpen && this.screen === 'playing') {
        this.terminalOpen = false;
        this.audio.playToggleClick(false);
        this.emitHud();
        return;
      }
      if (code === 'Escape' && this.pointerLocked) {
        // Browser will exit pointer lock; don't double-pause if user only wanted cursor back
        return;
      }
      if (this.screen === 'playing') {
        this.togglePause();
      } else if (this.screen === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
    } else if (code === 'KeyR' && (this.screen === 'playing' || this.screen === 'paused')) {
      this.restartGame();
    } else if (code === 'KeyT' && this.screen === 'playing') {
      this.toggleTerminal();
    } else if (code === 'Tab' && this.screen === 'playing') {
      this.toggleAuditVision();
    } else if (code === 'KeyF' && this.screen === 'playing') {
      this.toggleFlashlight();
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private readonly onWindowBlur = (): void => {
    this.keys.clear();
    this.isDragging = false;
  };

  private readonly onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.isDragging = false;
    }
  };

  private readonly onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private readonly onCanvasMouseDown = (e: MouseEvent): void => {
    if (this.screen !== 'playing' || this.terminalOpen) return;
    this.audio.init();
    this.isDragging = true;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    // Allow smooth click-drag look even if browser blocks pointer lock inside an iframe
    if (!this.pointerLocked && this.renderer.domElement.requestPointerLock) {
      try {
        const res = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      } catch {
        // Fallback drag look handles it gracefully
      }
    }
  };

  private readonly onMouseMove = (e: MouseEvent): void => {
    if (this.screen !== 'playing' || this.terminalOpen) return;
    if (this.pointerLocked) {
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    } else if (this.isDragging) {
      this.mouseDX += e.clientX - this.lastDragX;
      this.mouseDY += e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  };

  private readonly onMouseUp = (): void => {
    this.isDragging = false;
  };

  private readonly onWebGlContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost();
  };

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
  }

  private setScreen(screen: AppScreen): void {
    this.screen = screen;
    document.body.dataset.state = screen;
    if (screen !== 'playing' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.audio.setPaused(screen !== 'playing');
  }

  private showToast(msg: string, duration = 3.2): void {
    this.toastText = msg;
    this.toastTimer = duration;
  }

  public startGame(enableAudio = true): void {
    if (enableAudio) this.audio.init();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.keys.clear();
    this.justPressed.clear();
    this.resetSimulation();
    this.setScreen('playing');
    this.showToast('Sector 4 corridor active — follow the blue tin fence east.');
    this.emitHud();
  }

  public restartGame(): void {
    this.startGame(true);
  }

  public togglePause(): void {
    if (this.screen === 'playing') {
      this.keys.clear();
      this.isDragging = false;
      this.setScreen('paused');
      this.emitHud();
    } else if (this.screen === 'paused') {
      this.resumeGame();
    }
  }

  public resumeGame(): void {
    if (this.screen !== 'paused') return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.keys.clear();
    this.justPressed.clear();
    this.setScreen('playing');
    this.emitHud();
  }

  public returnToTitle(): void {
    this.keys.clear();
    this.resetSimulation();
    this.setScreen('title');
    this.emitHud();
  }

  public toggleMute(): void {
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
    this.emitHud();
  }

  public toggleAuditVision(): void {
    this.auditVision = !this.auditVision;
    this.audio.playToggleClick(this.auditVision);
    if (this.auditVision) {
      this.showToast('Audit Vision active — 110W BESCOM feeder lines exposed.');
    }
    this.emitHud();
  }

  public toggleFlashlight(): void {
    this.flashlightOn = !this.flashlightOn;
    this.audio.playToggleClick(this.flashlightOn);
    this.emitHud();
  }

  public toggleTerminal(): void {
    this.terminalOpen = !this.terminalOpen;
    this.audio.playToggleClick(this.terminalOpen);
    if (this.terminalOpen && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  private resetSimulation(): void {
    this.caseFile = newCase();
    this.lastPrompt = '';
    this.phase = GamePhase.INVESTIGATE_CORRIDOR;
    this.auditVision = false;
    this.flashlightOn = true;
    this.terminalOpen = false;
    this.lockdownTimer = LOCKDOWN_DURATION_S;
    this.purgeProgress = PURGE_START_PERCENT;
    this.exposure = 0;
    this.peakExposure = 0;
    this.peakWattage = 40;
    this.currentWattage = 40;
    this.signalStrength = 100;
    this.elapsedTime = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.defeatReason = null;
    this.toastText = '';
    this.toastTimer = 0;
    this.hasSmearClue = false;
    this.scannerSmashed = false;
    this.cablePulled = false;
    this.nvmeCollected = false;

    this.ledger.reset();
    this.velocity.x = this.velocity.z = 0;
    this.kavya.reset();
    this.kiosk.reset();
    this.suv.reset();
    this.serverRack.reset();
    this.world.ledgerWallTex.update(this.ledger.getVotesForBreach(), false);
    this.world.ledgerWallLight.color.setHex(0x10b981);
    this.world.ledgerWallLight.intensity = 40;

    this.camYaw = -Math.PI / 2;
    this.camPitch = 0.24;
    const p = this.kavya.getPosition();
    this.camera.position.set(p.x - 5.4, p.y + 3.0, p.z + 0.8);
    this.camera.lookAt(p.x + 8, p.y + 1.5, p.z - 5);
  }

  private ask(): void {
    this.keys.clear();
    this.justPressed.clear();
    this.isDragging = false;
    this.mouseDX = this.mouseDY = 0;
    this.lastPrompt = this.toastText = '';
    this.toastTimer = 0;
    this.setScreen('decision');
    this.emitHud();
  }

  public choose(action: Choice): void {
    if (this.screen !== 'decision') return;
    const next = decide(this.caseFile, action);
    if (next === this.caseFile) return;
    this.caseFile = next;
    if (next.stage !== 'closed') {
      if (action === 'mask') this.lockdownTimer -= REDACTION_SECONDS;
      const hint = next.stage === 'line'
        ? this.lockdownTimer + 's left. Smash the scanner [Space].'
        : 'Collect the NVMe sled [E].';
      this.showToast(records[action] + ' · ' + hint);
      this.setScreen('playing');
      this.emitHud();
      return;
    }

    if (next.verdict === 'publish') {
      this.ledger.activateAllRuralTrustees();
      this.world.ledgerWallTex.update(this.ledger.getVotesForBreach(), true);
      this.world.ledgerWallLight.color.setHex(0xef4444);
      this.world.ledgerWallLight.intensity = 65;
      this.particles.burst(this.serverRack.pos.clone().add(new THREE.Vector3(0, 1.4, 0.7)), 32, 0xef4444, 5.5);
      this.trauma = 0.8;
    }
    this.finishRun(this.ledger.isLockedCrimson(), null);
  }

  private finishRun(victory: boolean, reason: DefeatReason): void {
    this.defeatReason = reason;
    this.phase = victory ? GamePhase.VICTORY : reason ? GamePhase.DEFEAT : GamePhase.SETTLED;
    if (victory) {
      this.audio.playVictoryChord();
    } else if (reason) {
      this.audio.playDefeatSting();
    }

    const objectivesDone =
      (this.hasSmearClue ? 1 : 0) +
      (this.scannerSmashed ? 1 : 0) +
      (this.cablePulled ? 1 : 0) +
      (this.nvmeCollected ? 1 : 0);

    const summary: RunSummary = {
      victory,
      defeatReason: reason,
      elapsedTime: this.elapsedTime,
      votes: this.ledger.getVotesForBreach(),
      totalNodes: this.ledger.totalNodes,
      caseFile: this.caseFile,
      peakWattage: this.peakWattage,
      peakExposure: Math.round(this.peakExposure),
      purgePercentAtEnd: Math.round(this.purgeProgress),
      blockHash: this.ledger.blockHash,
      objectivesDone,
      objectivesTotal: 4,
    };
    this.setScreen('gameover');
    this.emitHud();
    this.callbacks.onRunEnd(summary);
  }

  private consumeKey(code: string): boolean {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  private positionTitleCamera(t: number): void {
    // Graceful sweeping live-world tour showing the blue tin corridor, Node 412, and Vidhana Soudha
    const sway = Math.sin(t * 0.22);
    _tourPos.set(-6.5 + sway * 3.8, 3.8 + Math.sin(t * 0.31) * 0.45, 9.2 + Math.cos(t * 0.18) * 1.6);
    _tourLook.set(16.0, 1.85, -3.5 + sway * 2.5);
    this.camera.position.copy(_tourPos);
    this.camera.lookAt(_tourLook);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    this.isTimeoutFrame = false;
    this.frameId = requestAnimationFrame(() => this.tick());
  }

  private afterDraw(): void {
    if (this.disposed) return;
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          this.isTimeoutFrame = true;
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.scheduleNextFrame();
        }
      };
      this.isTimeoutFrame = true;
      this.frameId = window.setTimeout(poll, 5);
    } catch {
      this.scheduleNextFrame();
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTs) / 1000;
    this.lastTs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.15);
    if (this.screen === 'decision') {
      this.scheduleNextFrame();
      return;
    }
    this.totalTime += dt;

    if (this.screen === 'title') {
      this.suv.update(dt, this.totalTime, false);
      this.kiosk.update(dt, this.totalTime, true, false);
      this.rain.update(this.kavya.getPosition(), dt);
      for (const lamp of this.world.lamps) {
        lamp.update(this.kavya.getPosition(), false, false, this.totalTime, dt);
      }
      this.positionTitleCamera(this.totalTime);
    } else if (this.screen === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else if (!this.terminalOpen) {
        // Catch up on slow displays without skipping triggers or sharp turns.
        const steps = Math.ceil(dt * 30);
        for (let i = 0; i < steps && this.screen === 'playing'; i++) {
          this.updatePlaying(dt / steps);
          this.justPressed.clear();
          if (this.hitstopTimer > 0) break;
        }
      }
      this.particles.update(dt);
      this.rain.update(this.kavya.getPosition(), dt);
    } else if (this.screen === 'gameover') {
      this.particles.update(dt);
      this.rain.update(this.kavya.getPosition(), dt);
      this.serverRack.update(this.purgeProgress, this.ledger.isLockedCrimson(), this.totalTime);
      this.kiosk.update(dt, this.totalTime, true, this.auditVision);
    }

    // Apply decaying trauma camera shake
    if (this.trauma > 0) {
      const shake = this.trauma * this.trauma;
      this.camera.rotation.z += (Math.random() * 2 - 1) * 0.04 * shake;
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
    }

    // Render
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.justPressed.clear();
    if (this.isSoftwareGl) {
      this.afterDraw();
    } else {
      this.scheduleNextFrame();
    }
  }

  private updatePlaying(dt: number): void {
    this.elapsedTime += dt;
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) this.toastText = '';
    }

    // Camera yaw/pitch from pointer lock or click-drag
    this.camYaw -= this.mouseDX * 0.0032;
    this.camPitch = Math.max(-0.15, Math.min(0.75, this.camPitch + this.mouseDY * 0.0024));
    this.mouseDX = 0;
    this.mouseDY = 0;

    // Movement relative to camera
    const crouching = this.keys.has('KeyC') || this.keys.has('ControlLeft');
    const sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && !crouching;
    const speed = crouching ? 2.3 : sprinting ? 7.6 : 4.4;

    _move.set(0, 0, 0);
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) _move.z -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) _move.z += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) _move.x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) _move.x += 1;

    const p = this.kavya.getPosition();
    _move.normalize().applyAxisAngle(_up, this.camYaw).multiplyScalar(speed);
    const actualSpeed = advancePlayer(p, this.velocity, _move, dt, this.world.colliders);
    p.y = THREE.MathUtils.damp(p.y, this.world.groundHeight(p.x, p.z), 32, dt);
    if (actualSpeed > 0.1) {
      const targetYaw = Math.atan2(-this.velocity.x, -this.velocity.z);
      let dYaw = targetYaw - this.kavya.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.kavya.yaw += dYaw * (1 - Math.exp(-12 * dt));
    }

    const landed = this.kavya.updateVisual(actualSpeed, crouching, this.flashlightOn, this.camPitch, dt);
    if (landed) this.audio.playFootstep(crouching);

    // Smooth over-the-shoulder camera follow
    const dist = crouching ? 4.8 : 5.5;
    _camOffset.set(
      Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist,
      2.05 + Math.sin(this.camPitch) * dist * 0.65,
      Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist,
    );
    _camDesired.set(p.x + _camOffset.x, Math.max(1.2, p.y + _camOffset.y), p.z + _camOffset.z);
    const camK = 1 - Math.exp(-16 * dt);
    this.camera.position.lerp(_camDesired, camK);
    _camLook.set(p.x, p.y + 1.35, p.z);
    // Pull in immediately at obstructions. Normal follow damping eases back out.
    const eye = this.camera.position;
    let contact = Infinity;
    for (const box of this.world.tallCover) {
      contact = Math.min(contact, segmentEntry(p.x, p.z, eye.x, eye.z, box));
    }
    if (contact <= 1) eye.lerp(_camLook, 1 - contact * 0.94);
    this.camera.lookAt(_camLook);

    // Update reactive streetlamps & Audit Vision conduit glow
    let maxWatt = 40;
    const lockdownActive = this.phase === GamePhase.PANIC_LOCKDOWN;
    for (let i = 0; i < this.world.lamps.length; i++) {
      const res = this.world.lamps[i].update(p, this.auditVision, lockdownActive, this.totalTime, dt);
      if (res.wattage > maxWatt) maxWatt = res.wattage;
    }
    this.currentWattage = maxWatt;
    if (maxWatt > this.peakWattage) this.peakWattage = maxWatt;

    const showTrail = this.auditVision || this.phase === GamePhase.TRACE_PLOT_9E;
    for (let i = 0; i < this.world.traceConduits.length; i++) {
      this.world.traceConduits[i].visible = showTrail;
    }
    if (showTrail) {
      this.world.traceConduitMat.opacity = 0.55 + Math.sin(this.totalTime * 6) * 0.25;
      this.world.traceConduitMat.color.setHex(
        this.auditVision ? 0x10b981 : 0xf59e0b,
      );
    }

    // Update Nair's Patrol SUV & RF Jammer
    this.suv.update(dt, this.totalTime, this.auditVision);
    const distSuv = p.distanceTo(this.suv.pos);
    this.signalStrength = computeSignalStrength(distSuv);
    this.audio.updateSuvProximity(distSuv);

    // Standing exposes Kavya above low barriers. Solid walls protect both stances.
    const cover = crouching ? this.world.coverBoxes : this.world.tallCover;
    const spotted = this.suv.isPlayerSpotted(p, crouching, cover);
    if (spotted && this.phase !== GamePhase.QUORUM_FINALE) {
      this.exposure = Math.min(100, this.exposure + dt * (this.suv.activeChase ? 42 : 28));
      if (this.exposure > this.peakExposure) this.peakExposure = this.exposure;
      if (this.exposure >= 100) {
        this.finishRun(false, 'exposed');
        return;
      }
    } else {
      this.exposure = Math.max(0, this.exposure - dt * 16);
    }

    // Story Phase Progression & Interactions
    const distKiosk = p.distanceTo(this.kiosk.pos);
    const distRack = p.distanceTo(this.serverRack.pos);
    let prompt = '';

    if (this.phase === GamePhase.INVESTIGATE_CORRIDOR && distKiosk < 6.0) {
      this.phase = GamePhase.INSPECT_NODE_412;
      this.showToast('Node 412 reached — inspect the optical thumb smear [E].');
    }

    if (this.phase === GamePhase.INSPECT_NODE_412 && distKiosk < 3.8) {
      prompt = '[E] Inspect smear & hit Panic Bar';
      if (this.consumeKey('KeyE')) {
        this.hasSmearClue = true;
        this.kiosk.triggerCrimson();
        this.suv.activeChase = true;
        this.phase = GamePhase.PANIC_LOCKDOWN;
        this.audio.playSakshiChime(900);
        this.trauma = 0.45;
        this.ask();
        return;
      }
    } else if (this.phase === GamePhase.PANIC_LOCKDOWN) {
      this.lockdownTimer = Math.max(0, this.lockdownTimer - dt);
      prompt = distKiosk < 3.8 ? '[Space] Smash quartz optical scanner' : 'Return to the scanner · ಸ್ಕ್ಯಾನರ್ ಬಳಿ ಬನ್ನಿ';
      if (this.lockdownTimer <= 0) {
        this.finishRun(false, 'lockdown');
        return;
      }
      if (distKiosk < 3.8 && this.consumeKey('Space')) {
        this.scannerSmashed = true;
        this.kiosk.smashScanner();
        this.hitstopTimer = 0.055;
        this.trauma = 0.72;
        this.audio.playGlassSmash();
        _burstPos.set(this.kiosk.pos.x, 1.62, this.kiosk.pos.z + 0.35);
        this.particles.burst(_burstPos, 28, 0xe0f2fe, 5.2);
        this.phase = GamePhase.TRACE_PLOT_9E;
        this.showToast('Scanner fractured — follow the 110W conduit north to Plot 9-E.');
      }
    } else if (this.phase === GamePhase.TRACE_PLOT_9E) {
      if (p.z < -26.5) {
        this.phase = GamePhase.RAID_SERVER_RACK;
        this.showToast('Plot 9-E purge active — yank the orange UPS cable [E].');
      }
    } else if (this.phase === GamePhase.RAID_SERVER_RACK) {
      this.purgeProgress = Math.min(100, this.purgeProgress + PURGE_RATE_PER_SEC * dt);
      if (this.purgeProgress >= 100) {
        this.finishRun(false, 'purge');
        return;
      }
      if (distRack < 4.0 && this.serverRack.powered) {
        prompt = '[E] Yank orange UPS power cable';
        if (this.consumeKey('KeyE')) {
          this.cablePulled = true;
          this.serverRack.yankCable();
          this.hitstopTimer = 0.05;
          this.trauma = 0.65;
          this.audio.playCableYank();
          this.particles.burst(this.serverRack.cableAnchor, 22, 0xf97316, 4.8);
          this.phase = GamePhase.QUORUM_FINALE;
          this.ask();
          return;
        }
      }
    } else if (this.phase === GamePhase.QUORUM_FINALE) {
      if (distRack < 4.0 && !this.serverRack.nvmeCollected) {
        prompt = '[E] Extract NVMe sled and decide its fate';
        if (this.consumeKey('KeyE')) {
          this.nvmeCollected = true;
          this.serverRack.collectNvme();
          this.ask();
          return;
        }
      }
    }

    this.kiosk.update(dt, this.totalTime, this.flashlightOn, this.auditVision);
    this.serverRack.update(this.purgeProgress, this.ledger.isLockedCrimson(), this.totalTime);

    // Throttled HUD updates (~10Hz) plus immediate emit on discrete phase/prompt changes
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.095 || prompt !== this.lastPrompt) {
      this.hudEmitAccum = 0;
      this.lastPrompt = prompt;
      this.emitHud(prompt);
    }
  }

  private lastPrompt = '';

  private computeGoalInfo(): { distance: number; label: string } {
    const p = this.kavya.getPosition();
    if (
      this.phase === GamePhase.INVESTIGATE_CORRIDOR ||
      this.phase === GamePhase.INSPECT_NODE_412 ||
      this.phase === GamePhase.PANIC_LOCKDOWN
    ) {
      return {
        distance: Math.round(p.distanceTo(this.kiosk.pos)),
        label: 'Node 412',
      };
    }
    return {
      distance: Math.round(p.distanceTo(this.serverRack.pos)),
      label: 'Plot 9-E',
    };
  }

  public getEscrowLedger(): SakshiLedger {
    return this.ledger;
  }

  private emitHud(prompt = this.lastPrompt): void {
    const goal = this.computeGoalInfo();
    const target = goal.label === 'Node 412' ? this.kiosk.pos : this.serverRack.pos;
    const p = this.kavya.getPosition();
    const bearing = Math.atan2(target.x - p.x, p.z - target.z) + this.camYaw;
    const arrow = '↑↗→↘↓↙←↖'[Math.round(bearing * 4 / Math.PI) & 7];
    const crouching = this.keys.has('KeyC') || this.keys.has('ControlLeft');
    this.callbacks.onHudUpdate({
      screen: this.screen,
      phase: this.phase,
      auditVision: this.auditVision,
      flashlightOn: this.flashlightOn,
      crouching,
      muted: this.muted,
      terminalOpen: this.terminalOpen,
      lampWattage: this.currentWattage,
      signalStrength: this.signalStrength,
      exposure: Math.round(this.exposure),
      lockdownTimer: this.lockdownTimer,
      purgeProgress: this.purgeProgress,
      votes: this.ledger.getVotesForBreach(),
      totalNodes: this.ledger.totalNodes,
      caseFile: this.caseFile,
      ledgerStatus: this.ledger.status,
      blockHash: this.ledger.blockHash,
      objective: getObjectiveText(this.phase),
      prompt,
      pointerLocked: this.pointerLocked,
      elapsedTime: this.elapsedTime,
      defeatReason: this.defeatReason,
      hasSmearClue: this.hasSmearClue,
      scannerSmashed: this.scannerSmashed,
      cablePulled: this.cablePulled,
      nvmeCollected: this.nvmeCollected,
      toastText: this.toastText,
      distanceToGoal: goal.distance,
      goalLabel: goal.distance > 3 ? arrow + ' ' + goal.label : goal.label,
      activatedTrustees: Array.from(this.ledger.localKeyNodes),
    });
  }

  public dispose(): void {
    this.disposed = true;
    if (this.isTimeoutFrame) {
      window.clearTimeout(this.frameId);
    } else {
      cancelAnimationFrame(this.frameId);
    }
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.removeEventListener('mousedown', this.onCanvasMouseDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onWebGlContextLost);

    this.audio.dispose();
    this.serverRack.dispose();
    this.world.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
