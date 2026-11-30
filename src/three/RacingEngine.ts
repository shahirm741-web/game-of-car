import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import { CAR_COLORS, CAR_MODELS } from '../data/gameData';
import {
  CameraMode,
  CarColorOption,
  CarSpec,
  GameSettings,
  LevelConfig,
  MinimapDot,
  RaceResult,
  RaceTelemetry,
} from '../types/game';
import { buildSupercar, buildTrafficCar, BuiltSupercar } from './carBuilder';
import { buildTrack, BuiltTrack } from './trackBuilder';

interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  handbrake: boolean;
  nitro: boolean;
}

interface AiRacer {
  id: number;
  built: BuiltSupercar;
  colorHex: string;
  trackT: number;
  lap: number;
  totalProgress: number;
  laneOffset: number;
  targetLane: number;
  laneTimer: number;
  speed: number;
  baseSpeed: number;
  headingOffset: number;
  wheelSpin: number;
  checkpointMid: boolean;
}

interface TrafficActor {
  root: THREE.Group;
  wheels: THREE.Group[];
  trackT: number;
  laneOffset: number;
  speed: number;
  radius: number;
  wheelSpin: number;
  nearMissed: boolean;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _right = new THREE.Vector3();
const _back = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _aiPos = new THREE.Vector3();
const _aiTan = new THREE.Vector3();
const _aiRight = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _yawQuat = new THREE.Quaternion();
const _rollQuat = new THREE.Quaternion();

export class RacingEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private track: BuiltTrack | null = null;
  private playerCar: BuiltSupercar | null = null;
  private aiRacers: AiRacer[] = [];
  private trafficActors: TrafficActor[] = [];
  private particles: Particle[] = [];
  private particlePoolGeo: THREE.BoxGeometry;
  private sparkMat: THREE.MeshBasicMaterial;
  private smokeMat: THREE.MeshBasicMaterial;

  private frameId = 0;
  private lastTime = performance.now();
  private disposed = false;

  // Mode & Configuration
  private mode: 'showcase' | 'countdown' | 'racing' | 'paused' | 'ended' = 'showcase';
  private showcaseAngle = 0.65;
  private currentLevel: LevelConfig;
  private currentCarSpec: CarSpec;
  private currentColor: CarColorOption;
  private settings: GameSettings;
  private bestScore = 0;

  // Player Physics State
  private playerT = 0;
  private playerLap = 1;
  private playerCheckpointMid = false;
  private playerTotalProgress = 0;
  private playerLane = 0;
  private playerSpeed = 0; // m/s
  private playerHeading = 0; // radians relative to track tangent
  private playerSteerVisual = 0;
  private playerWheelSpin = 0;
  private playerNitro = 100;
  private playerHealth = 100;
  private collisionCooldown = 0;
  private cameraShake = 0;
  private cameraMode: CameraMode = 'chase';

  // Race Timers & Scoring
  private countdownTimer = 3.6;
  private lastBeepDigit = 4;
  private elapsedTime = 0;
  private lapStartTime = 0;
  private bestLapTime = Infinity;
  private score = 0;
  private nearMissCount = 0;
  private collisionCount = 0;

  // Input
  private input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    handbrake: false,
    nitro: false,
  };

  // Callbacks
  private onTelemetry: (t: RaceTelemetry) => void;
  private onCountdownGo: () => void;
  private onRaceFinish: (result: RaceResult) => void;
  private telemetryTickAccum = 0;

  constructor(
    container: HTMLElement,
    initialLevel: LevelConfig,
    initialCar: CarSpec,
    initialColor: CarColorOption,
    initialSettings: GameSettings,
    bestScore: number,
    callbacks: {
      onTelemetry: (t: RaceTelemetry) => void;
      onCountdownGo: () => void;
      onRaceFinish: (result: RaceResult) => void;
    }
  ) {
    this.container = container;
    this.currentLevel = initialLevel;
    this.currentCarSpec = initialCar;
    this.currentColor = initialColor;
    this.settings = { ...initialSettings };
    this.bestScore = bestScore;
    this.onTelemetry = callbacks.onTelemetry;
    this.onCountdownGo = callbacks.onCountdownGo;
    this.onRaceFinish = callbacks.onRaceFinish;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphicsQuality === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    container.appendChild(this.renderer.domElement);

    // WebGL Context Loss safety
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.2,
      1900
    );

    // 3-Point Outdoor Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x334155, 0.75);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.sunLight.position.set(120, 180, 90);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 380;
    const d = 55;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x60a5fa, 0.55);
    this.rimLight.position.set(-80, 60, -100);
    this.scene.add(this.rimLight);

    // Particle pool resources
    this.particlePoolGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    this.sparkMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    this.smokeMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.45,
    });

    this.rebuildWorld(this.currentLevel);
    this.rebuildPlayerCar(this.currentCarSpec, this.currentColor);
    this.placeShowcasePose();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.lastTime = performance.now();
    this.startLoop();
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public setBestScore(best: number): void {
    this.bestScore = best;
  }

  public updateSettings(settings: GameSettings): void {
    this.settings = { ...settings };
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphicsQuality === 'high';
  }

  public setCarAndColor(spec: CarSpec, color: CarColorOption): void {
    const needsRebuild = spec.id !== this.currentCarSpec.id || color.id !== this.currentColor.id;
    this.currentCarSpec = spec;
    this.currentColor = color;
    if (needsRebuild) {
      this.rebuildPlayerCar(spec, color);
      if (this.mode === 'showcase') {
        this.placeShowcasePose();
      }
    }
  }

  public setLevelPreview(level: LevelConfig): void {
    if (level.id !== this.currentLevel.id) {
      this.currentLevel = level;
      this.rebuildWorld(level);
      this.placeShowcasePose();
    }
  }

  public setShowcaseMode(): void {
    this.mode = 'showcase';
    soundEngine.setRacingActive(false);
    this.clearAiAndTraffic();
    this.placeShowcasePose();
  }

  public startRace(level: LevelConfig, spec: CarSpec, color: CarColorOption): void {
    soundEngine.unlock();
    if (level.id !== this.currentLevel.id) {
      this.currentLevel = level;
      this.rebuildWorld(level);
    }
    this.setCarAndColor(spec, color);
    this.setupGridAndActors();

    this.mode = 'countdown';
    this.countdownTimer = 3.4;
    this.lastBeepDigit = 4;
    this.elapsedTime = 0;
    this.lapStartTime = 0;
    this.bestLapTime = Infinity;
    this.score = 0;
    this.nearMissCount = 0;
    this.collisionCount = 0;
    this.playerSpeed = 0;
    this.playerHeading = 0;
    this.playerSteerVisual = 0;
    this.playerNitro = 100;
    this.playerHealth = 100;
    this.collisionCooldown = 0;
    this.cameraShake = 0;
    soundEngine.setRacingActive(true);
    this.emitTelemetry();
  }

  public pauseRace(): void {
    if (this.mode === 'racing' || this.mode === 'countdown') {
      this.mode = 'paused';
      soundEngine.silenceVehicleLoops();
    }
  }

  public resumeRace(): void {
    if (this.mode === 'paused') {
      this.mode = this.countdownTimer > 0 ? 'countdown' : 'racing';
      this.lastTime = performance.now();
    }
  }

  public cycleCamera(): CameraMode {
    const order: CameraMode[] = ['chase', 'far', 'cockpit'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.cameraMode = next;
    this.emitTelemetry();
    return next;
  }

  public setInputKey(key: keyof InputState, pressed: boolean): void {
    this.input[key] = pressed;
  }

  public clearAllInputs(): void {
    this.input.up = false;
    this.input.down = false;
    this.input.left = false;
    this.input.right = false;
    this.input.handbrake = false;
    this.input.nitro = false;
  }

  private rebuildWorld(level: LevelConfig): void {
    if (this.track) {
      this.scene.remove(this.track.group);
      this.disposeObject3D(this.track.group);
      this.track = null;
    }

    // Configure lighting & atmospheric fog per level theme
    if (level.theme === 'sunset') {
      this.scene.background = new THREE.Color(0xfb923c);
      this.scene.fog = new THREE.FogExp2(0xfdba74, 0.0014);
      this.sunLight.color.setHex(0xffedd5);
      this.sunLight.intensity = 2.1;
      this.hemiLight.color.setHex(0xfdba74);
      this.hemiLight.groundColor.setHex(0x1e293b);
      this.hemiLight.intensity = 0.85;
      this.renderer.toneMappingExposure = 1.12;
    } else if (level.theme === 'alpine') {
      this.scene.background = new THREE.Color(0xbae6fd);
      this.scene.fog = new THREE.FogExp2(0xbae6fd, 0.0011);
      this.sunLight.color.setHex(0xffffff);
      this.sunLight.intensity = 2.2;
      this.hemiLight.color.setHex(0x7dd3fc);
      this.hemiLight.groundColor.setHex(0x334155);
      this.hemiLight.intensity = 0.9;
      this.renderer.toneMappingExposure = 1.08;
    } else {
      this.scene.background = new THREE.Color(0x090d16);
      this.scene.fog = new THREE.FogExp2(0x0f172a, 0.0022);
      this.sunLight.color.setHex(0x93c5fd);
      this.sunLight.intensity = 1.15;
      this.hemiLight.color.setHex(0x38bdf8);
      this.hemiLight.groundColor.setHex(0x090d16);
      this.hemiLight.intensity = 0.72;
      this.renderer.toneMappingExposure = 1.24;
    }

    this.track = buildTrack(level, this.maxAnisotropy);
    this.scene.add(this.track.group);
  }

  private rebuildPlayerCar(spec: CarSpec, color: CarColorOption): void {
    if (this.playerCar) {
      this.scene.remove(this.playerCar.root);
      this.disposeObject3D(this.playerCar.root);
    }
    this.playerCar = buildSupercar(spec, color.hex, color.accentHex, this.isSoftwareGl);
    this.scene.add(this.playerCar.root);
  }

  private clearAiAndTraffic(): void {
    for (const ai of this.aiRacers) {
      this.scene.remove(ai.built.root);
      this.disposeObject3D(ai.built.root);
    }
    this.aiRacers = [];

    for (const tr of this.trafficActors) {
      this.scene.remove(tr.root);
      this.disposeObject3D(tr.root);
    }
    this.trafficActors = [];

    for (const p of this.particles) {
      this.scene.remove(p.mesh);
    }
    this.particles = [];
  }

  private placeShowcasePose(): void {
    if (!this.track || !this.playerCar) return;
    this.playerT = 0.992;
    this.playerLane = 0;
    this.playerHeading = 0;
    this.track.getFrameAtT(this.playerT, _pos, _tan, _right);
    this.playerCar.root.position.copy(_pos);
    _back.copy(_tan).negate();
    _mat4.makeBasis(_right, _up, _back);
    this.playerCar.root.quaternion.setFromRotationMatrix(_mat4);
    this.playerCar.bodyGroup.rotation.set(0, 0, 0);
    this.playerCar.nitroFlames.forEach((f) => (f.visible = false));
  }

  private setupGridAndActors(): void {
    if (!this.track || !this.playerCar) return;
    this.clearAiAndTraffic();

    // Player starts P6 at back of grid (t = 0.985) so overtaking feels thrilling right away
    this.playerT = 0.985;
    this.playerLap = 1;
    this.playerCheckpointMid = false;
    this.playerTotalProgress = 0;
    this.playerLane = -3.0;
    this.updateCarWorldTransform(this.playerCar.root, this.playerT, this.playerLane, 0, 0);

    // Spawn AI Opponent Racers ahead on the starting grid
    const aiPalette = CAR_COLORS.filter((c) => c.id !== this.currentColor.id);
    for (let i = 0; i < this.currentLevel.aiCount; i++) {
      const spec = CAR_MODELS[(i + 1) % CAR_MODELS.length];
      const col = aiPalette[i % aiPalette.length];
      const built = buildSupercar(spec, col.hex, col.accentHex, this.isSoftwareGl);
      this.scene.add(built.root);

      const gridRow = Math.floor(i / 2);
      const gridCol = i % 2 === 0 ? 3.2 : -3.2;
      const startT = (0.988 + gridRow * 0.006) % 1;
      const baseSpeed =
        (spec.topSpeedKmh / 3.6) *
        this.currentLevel.aiSpeedFactor *
        (0.92 + (i % 3) * 0.045);

      const ai: AiRacer = {
        id: i,
        built,
        colorHex: col.hex,
        trackT: startT,
        lap: 1,
        totalProgress: startT > 0.5 ? startT - 1 : startT,
        laneOffset: gridCol,
        targetLane: gridCol,
        laneTimer: 1.5 + Math.random() * 2,
        speed: 0,
        baseSpeed,
        headingOffset: 0,
        wheelSpin: 0,
        checkpointMid: false,
      };
      this.updateCarWorldTransform(built.root, ai.trackT, ai.laneOffset, 0, 0);
      this.aiRacers.push(ai);
    }

    // Spawn Traffic Vehicles distributed along the track
    const trafficColors = [0xe2e8f0, 0x64748b, 0x0284c7, 0xd97706, 0x16a34a, 0x991b1b];
    const variants: ('sedan' | 'suv' | 'truck')[] = ['sedan', 'suv', 'truck'];
    const trafficLanes = [-7.2, -2.6, 2.6, 7.2];

    for (let i = 0; i < this.currentLevel.trafficCount; i++) {
      const variant = variants[i % variants.length];
      const colorHex = trafficColors[i % trafficColors.length];
      const built = buildTrafficCar(variant, colorHex);
      this.scene.add(built.root);

      const t = 0.07 + (i / this.currentLevel.trafficCount) * 0.86;
      const laneOffset = trafficLanes[(i * 5 + this.currentLevel.id) % trafficLanes.length];
      const speed = variant === 'truck' ? 15.5 : variant === 'suv' ? 19.5 : 22.5;

      this.updateCarWorldTransform(built.root, t, laneOffset, 0, 0);
      this.trafficActors.push({
        root: built.root,
        wheels: built.wheels,
        trackT: t,
        laneOffset,
        speed,
        radius: variant === 'truck' ? 2.2 : 1.75,
        wheelSpin: 0,
        nearMissed: false,
      });
    }

    // Reset obstacles & nitro pads
    for (const obs of this.track.obstacles) {
      obs.hitCooldown = 0;
      obs.mesh.visible = true;
    }
    for (const pad of this.track.nitroPads) {
      pad.cooldown = 0;
      pad.mesh.visible = true;
    }

    // Snap camera immediately behind car on grid
    this.updateCamera(1.0);
  }

  private updateCarWorldTransform(
    obj: THREE.Object3D,
    t: number,
    laneOffset: number,
    headingOffset: number,
    rollAngle: number
  ): void {
    if (!this.track) return;
    this.track.getFrameAtT(t, _pos, _tan, _right);
    obj.position.copy(_pos).addScaledVector(_right, laneOffset);

    _back.copy(_tan).negate();
    _mat4.makeBasis(_right, _up, _back);
    _quat.setFromRotationMatrix(_mat4);

    if (Math.abs(headingOffset) > 0.0001) {
      _yawQuat.setFromAxisAngle(_up, headingOffset);
      _quat.multiply(_yawQuat);
    }
    if (Math.abs(rollAngle) > 0.0001) {
      _rollQuat.setFromAxisAngle(new THREE.Vector3(0, 0, 1), rollAngle);
      _quat.multiply(_rollQuat);
    }
    obj.quaternion.copy(_quat);
  }

  private spawnParticles(origin: THREE.Vector3, count: number, isSpark: boolean): void {
    const maxParticles = 90;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= maxParticles) break;
      const mesh = new THREE.Mesh(
        this.particlePoolGeo,
        isSpark ? this.sparkMat : this.smokeMat
      );
      mesh.position.copy(origin);
      mesh.position.y += 0.35 + Math.random() * 0.4;
      const scale = isSpark ? 0.55 + Math.random() * 0.6 : 1.1 + Math.random() * 1.4;
      mesh.scale.setScalar(scale);
      this.scene.add(mesh);

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * (isSpark ? 14 : 4),
        (isSpark ? 3 : 1.2) + Math.random() * (isSpark ? 7 : 2.5),
        (Math.random() - 0.5) * (isSpark ? 14 : 4)
      );
      this.particles.push({
        mesh,
        vel,
        life: 0,
        maxLife: isSpark ? 0.35 + Math.random() * 0.25 : 0.45 + Math.random() * 0.25,
      });
    }
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      this.update(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number): void {
    if (!this.track || !this.playerCar) return;

    // Animate scenic world elements (helicopter, balloons, waterfall, nitro pads)
    if (this.mode !== 'paused') {
      const anim = this.track.animated;
      anim.heliMainRotor.rotation.y += dt * 22;
      anim.heliTailRotor.rotation.x += dt * 28;
      const heliAngle = performance.now() * 0.00018;
      anim.helicopter.position.x = 140 + Math.cos(heliAngle) * 190;
      anim.helicopter.position.z = -120 + Math.sin(heliAngle) * 190;
      anim.helicopter.rotation.y = -heliAngle;

      const tSec = performance.now() * 0.001;
      for (const b of anim.balloons) {
        b.group.position.y = b.basePos.y + Math.sin(tSec * 0.55 + b.phase) * 5.5;
        b.group.rotation.y += dt * 0.12;
      }
      if (anim.waterfallTex) {
        anim.waterfallTex.offset.y -= dt * 0.85;
      }
      for (const pad of anim.nitroPads) {
        if (pad.cooldown > 0) {
          pad.cooldown = Math.max(0, pad.cooldown - dt);
          pad.mesh.visible = pad.cooldown === 0;
        }
        if (pad.mesh.visible && pad.mesh.children[1]) {
          pad.mesh.children[1].rotation.y += dt * 2.8;
          pad.mesh.children[1].position.y = 1.15 + Math.sin(tSec * 4 + pad.id) * 0.18;
        }
      }
    }

    // Showcase Orbit Mode (Main Menu / Garage)
    if (this.mode === 'showcase') {
      this.showcaseAngle += dt * 0.35;
      const carPos = this.playerCar.root.position;
      const radius = 5.9;
      this.camera.position.set(
        carPos.x + Math.sin(this.showcaseAngle) * radius,
        carPos.y + 1.95,
        carPos.z + Math.cos(this.showcaseAngle) * radius
      );
      this.camera.lookAt(carPos.x, carPos.y + 0.75, carPos.z);
      this.camera.fov = 52;
      this.camera.updateProjectionMatrix();
      this.sunLight.position.set(carPos.x + 80, carPos.y + 120, carPos.z + 60);
      this.sunLight.target.position.copy(carPos);
      return;
    }

    if (this.mode === 'paused' || this.mode === 'ended') {
      return;
    }

    // Countdown Phase
    if (this.mode === 'countdown') {
      this.countdownTimer -= dt;
      const digit = Math.ceil(this.countdownTimer);
      if (digit < this.lastBeepDigit && digit >= 1 && digit <= 3) {
        this.lastBeepDigit = digit;
        soundEngine.playCountdownBeep(false);
      }
      if (this.countdownTimer <= 0) {
        this.mode = 'racing';
        soundEngine.playCountdownBeep(true);
        this.onCountdownGo();
      }
      this.updateCamera(dt);
      this.telemetryTickAccum += dt;
      if (this.telemetryTickAccum >= 0.05) {
        this.telemetryTickAccum = 0;
        this.emitTelemetry();
      }
      return;
    }

    // Active Racing Simulation
    this.elapsedTime += dt;
    if (this.collisionCooldown > 0) {
      this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    }
    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);
    }

    this.updatePlayerPhysics(dt);
    this.updateAiRacers(dt);
    this.updateTraffic(dt);
    this.checkCollisions();
    this.updateParticles(dt);
    this.updateCamera(dt);

    // Move directional shadow frustum with the player car
    this.sunLight.position.set(
      this.playerCar.root.position.x + 85,
      this.playerCar.root.position.y + 130,
      this.playerCar.root.position.z + 75
    );
    this.sunLight.target.position.copy(this.playerCar.root.position);

    // Check Time Limit or Wrecked Game Over
    if (this.playerHealth <= 0) {
      this.finishRace(false, 'Vehicle Wrecked — Hull Integrity Reached 0%');
      return;
    }
    if (this.elapsedTime >= this.currentLevel.timeLimitSec) {
      this.finishRace(false, 'Time Expired Before Crossing the Finish Line');
      return;
    }

    this.telemetryTickAccum += dt;
    if (this.telemetryTickAccum >= 0.04) {
      this.telemetryTickAccum = 0;
      this.emitTelemetry();
    }
  }

  private updatePlayerPhysics(dt: number): void {
    if (!this.track || !this.playerCar) return;

    const maxBaseSpeed = this.currentCarSpec.topSpeedKmh / 3.6;
    const isNitro = this.input.nitro && this.playerNitro > 1.5 && this.playerSpeed > 8;
    const maxSpeed = isNitro ? maxBaseSpeed * 1.24 : maxBaseSpeed;
    const accelRate = (this.currentCarSpec.acceleration / 100) * 32 * (isNitro ? 1.75 : 1);
    const brakeRate = 48;

    // Longitudinal acceleration / braking / drag
    if (this.input.up) {
      this.playerSpeed += accelRate * dt;
    } else if (this.input.down) {
      if (this.playerSpeed > 1) {
        this.playerSpeed -= brakeRate * dt;
      } else {
        this.playerSpeed -= 18 * dt;
      }
    } else {
      // Natural rolling drag
      this.playerSpeed *= Math.exp(-0.55 * dt);
    }

    // Handbrake slows forward speed slightly while unlocking sharper turn rate
    const isDrifting = this.input.handbrake && Math.abs(this.playerSpeed) > 12;
    if (isDrifting) {
      this.playerSpeed *= Math.exp(-0.75 * dt);
    }

    this.playerSpeed = THREE.MathUtils.clamp(this.playerSpeed, -18, maxSpeed);

    // Nitro consumption & regeneration
    if (isNitro) {
      const drainRate = 28 * (85 / this.currentCarSpec.nitroCapacity);
      this.playerNitro = Math.max(0, this.playerNitro - drainRate * dt);
    } else {
      const regenRate = isDrifting ? 14 : 3.2;
      this.playerNitro = Math.min(100, this.playerNitro + regenRate * dt);
    }

    // Steering & Lateral Handling
    const steerInput = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0);
    const handlingFactor = (this.currentCarSpec.handling / 100) * this.settings.steeringSensitivity;
    const speedFactor = THREE.MathUtils.clamp(Math.abs(this.playerSpeed) / 22, 0.25, 1.0);
    const dirSign = this.playerSpeed >= -0.5 ? 1 : -1;

    const turnRate =
      steerInput *
      dirSign *
      (isDrifting ? 2.05 : 1.48) *
      handlingFactor *
      speedFactor;

    this.playerHeading += turnRate * dt;

    // Natural grip aligns heading slightly back when no steer input, unless drifting
    if (steerInput === 0 && !isDrifting) {
      this.playerHeading = THREE.MathUtils.damp(this.playerHeading, 0, 2.4, dt);
    }
    this.playerHeading = THREE.MathUtils.clamp(this.playerHeading, -1.35, 1.35);

    // Advance curvilinear track coordinates
    const forwardVel = this.playerSpeed * Math.cos(this.playerHeading);
    const lateralVel = -this.playerSpeed * Math.sin(this.playerHeading);

    const prevT = this.playerT;
    this.playerT = (((this.playerT + (forwardVel * dt) / this.track.totalLength) % 1) + 1) % 1;
    this.playerLane += lateralVel * dt;

    // Guardrail containment
    const maxLane = this.track.roadHalfWidth - 1.35;
    if (Math.abs(this.playerLane) > maxLane) {
      this.playerLane = Math.sign(this.playerLane) * maxLane;
      if (Math.abs(this.playerSpeed) > 15 && this.collisionCooldown <= 0) {
        this.playerSpeed *= 0.84;
        this.playerHealth = Math.max(0, this.playerHealth - 3);
        this.collisionCooldown = 0.45;
        this.cameraShake = 0.28;
        soundEngine.playCollision(0.45);
        this.spawnParticles(this.playerCar.root.position, 10, true);
      }
      this.playerHeading *= -0.35;
    }

    // Checkpoint & Lap Progression
    if (this.playerT > 0.35 && this.playerT < 0.65) {
      this.playerCheckpointMid = true;
    }
    if (prevT > 0.85 && this.playerT < 0.15 && this.playerCheckpointMid) {
      this.playerCheckpointMid = false;
      const lapDuration = this.elapsedTime - this.lapStartTime;
      if (lapDuration > 8 && lapDuration < this.bestLapTime) {
        this.bestLapTime = lapDuration;
      }
      this.lapStartTime = this.elapsedTime;
      this.score += 1000;

      if (this.playerLap >= this.currentLevel.laps) {
        const finalPos = this.computePlayerPosition();
        const won = finalPos <= this.currentLevel.targetPosition;
        this.finishRace(
          won,
          won
            ? `Finished P${finalPos} in ${this.currentLevel.name}!`
            : `Finished P${finalPos} — Top ${this.currentLevel.targetPosition} Required to Advance`
        );
        return;
      } else {
        this.playerLap += 1;
        soundEngine.playLapChime();
      }
    }

    // Track continuous progress for accurate position ranking
    if (this.playerLap === 1 && this.playerT > 0.7 && !this.playerCheckpointMid) {
      this.playerTotalProgress = this.playerT - 1;
    } else {
      this.playerTotalProgress = (this.playerLap - 1) + this.playerT;
    }

    // Score ticks up cleanly for high-speed driving & drifting
    const speedRatio = Math.abs(this.playerSpeed) / maxBaseSpeed;
    this.score += dt * (speedRatio * 45 + (isDrifting ? 90 : 0) + (isNitro ? 65 : 0));

    // Visual Car Animations (Wheel spin, front wheel steering, steering wheel, body roll, brake lights, nitro flames)
    this.playerSteerVisual = THREE.MathUtils.damp(this.playerSteerVisual, steerInput * 0.42, 12, dt);
    this.playerWheelSpin -= (this.playerSpeed / 0.36) * dt;

    for (const w of this.playerCar.wheels) {
      w.rotation.x = this.playerWheelSpin;
    }
    for (const p of this.playerCar.frontWheelPivots) {
      p.rotation.y = this.playerSteerVisual;
    }
    this.playerCar.steeringWheel.rotation.z = this.playerSteerVisual * 1.9;

    const driftVisualYaw = isDrifting ? steerInput * 0.22 : 0;
    const bodyRoll = -steerInput * speedRatio * 0.055;
    this.updateCarWorldTransform(
      this.playerCar.root,
      this.playerT,
      this.playerLane,
      this.playerHeading + driftVisualYaw,
      bodyRoll
    );

    // Taillight brightness on brake
    this.playerCar.brakeMat.emissiveIntensity = this.input.down || this.input.handbrake ? 4.2 : 1.3;

    // Nitro exhaust flames
    for (const flame of this.playerCar.nitroFlames) {
      flame.visible = isNitro;
      if (isNitro) {
        const flicker = 0.85 + Math.random() * 0.5;
        flame.scale.set(1, 1, flicker);
      }
    }

    // Drift tire smoke
    if (isDrifting && Math.random() < 0.65) {
      this.spawnParticles(this.playerCar.root.position, 2, false);
    }

    // Update Web Audio engine sound
    const speedKmh = Math.abs(this.playerSpeed) * 3.6;
    const gear = Math.min(6, Math.max(1, Math.floor(speedKmh / 52) + 1));
    const rpmRatio = 0.28 + ((speedKmh % 52) / 52) * 0.72;
    soundEngine.updateVehicleTelemetry(rpmRatio, speedRatio, isDrifting, isNitro, this.input.up);
  }

  private updateAiRacers(dt: number): void {
    if (!this.track) return;
    const maxLane = this.track.roadHalfWidth - 1.8;

    for (const ai of this.aiRacers) {
      // Gentle rubber-banding relative to player
      const deltaProg = this.playerTotalProgress - ai.totalProgress;
      const rubberBand = THREE.MathUtils.clamp(deltaProg * 28, -5, 10);
      const targetSpeed = ai.baseSpeed + rubberBand;

      ai.speed = THREE.MathUtils.damp(ai.speed, targetSpeed, 1.4, dt);

      // Periodic lane weaving & obstacle avoidance
      ai.laneTimer -= dt;
      if (ai.laneTimer <= 0) {
        ai.laneTimer = 2.0 + Math.random() * 2.5;
        ai.targetLane = THREE.MathUtils.clamp((Math.random() - 0.5) * 14, -maxLane, maxLane);
      }

      // Steer away from nearby traffic ahead
      for (const tr of this.trafficActors) {
        let dtForward = tr.trackT - ai.trackT;
        if (dtForward < 0) dtForward += 1;
        if (dtForward > 0 && dtForward < 0.03 && Math.abs(tr.laneOffset - ai.laneOffset) < 2.8) {
          ai.targetLane = ai.laneOffset > 0 ? -4.5 : 4.5;
        }
      }

      const prevLane = ai.laneOffset;
      ai.laneOffset = THREE.MathUtils.damp(ai.laneOffset, ai.targetLane, 2.2, dt);
      const latVel = (ai.laneOffset - prevLane) / dt;
      ai.headingOffset = THREE.MathUtils.clamp(-latVel / Math.max(10, ai.speed), -0.35, 0.35);

      const prevT = ai.trackT;
      ai.trackT = (ai.trackT + (ai.speed * dt) / this.track.totalLength) % 1;
      if (ai.trackT > 0.35 && ai.trackT < 0.65) ai.checkpointMid = true;
      if (prevT > 0.85 && ai.trackT < 0.15 && ai.checkpointMid) {
        ai.checkpointMid = false;
        ai.lap += 1;
      }
      if (ai.lap === 1 && ai.trackT > 0.7 && !ai.checkpointMid) {
        ai.totalProgress = ai.trackT - 1;
      } else {
        ai.totalProgress = (ai.lap - 1) + ai.trackT;
      }

      ai.wheelSpin -= (ai.speed / 0.36) * dt;
      for (const w of ai.built.wheels) w.rotation.x = ai.wheelSpin;
      this.updateCarWorldTransform(ai.built.root, ai.trackT, ai.laneOffset, ai.headingOffset, 0);
    }
  }

  private updateTraffic(dt: number): void {
    if (!this.track) return;
    for (const tr of this.trafficActors) {
      tr.trackT = (tr.trackT + (tr.speed * dt) / this.track.totalLength) % 1;
      tr.wheelSpin -= (tr.speed / 0.36) * dt;
      for (const w of tr.wheels) w.rotation.x = tr.wheelSpin;
      this.updateCarWorldTransform(tr.root, tr.trackT, tr.laneOffset, 0, 0);
    }
  }

  private checkCollisions(): void {
    if (!this.track || !this.playerCar) return;
    const pPos = this.playerCar.root.position;

    // 1. Player vs AI Racers
    for (const ai of this.aiRacers) {
      const distSq = pPos.distanceToSquared(ai.built.root.position);
      if (distSq < 7.2) {
        const pushDir = this.playerLane >= ai.laneOffset ? 1 : -1;
        this.playerLane += pushDir * 0.45;
        ai.laneOffset -= pushDir * 0.45;
        if (this.collisionCooldown <= 0) {
          this.playerSpeed *= 0.88;
          this.collisionCooldown = 0.5;
          this.cameraShake = 0.35;
          soundEngine.playCollision(0.6);
          this.spawnParticles(pPos, 12, true);
        }
      }
    }

    // 2. Player vs Traffic Vehicles (+ Near Miss detection!)
    for (const tr of this.trafficActors) {
      const distSq = pPos.distanceToSquared(tr.root.position);
      const hitRad = 1.9 + tr.radius;
      if (distSq < hitRad * hitRad) {
        if (this.collisionCooldown <= 0) {
          this.playerSpeed *= 0.42;
          this.playerHealth = Math.max(0, this.playerHealth - 16);
          this.collisionCount += 1;
          this.collisionCooldown = 0.9;
          this.cameraShake = 0.75;
          soundEngine.playCollision(1.0);
          this.spawnParticles(pPos, 22, true);
        }
        const pushDir = this.playerLane >= tr.laneOffset ? 1 : -1;
        this.playerLane += pushDir * 1.1;
      } else if (distSq < 14.5 && !tr.nearMissed && this.playerSpeed > 34) {
        tr.nearMissed = true;
        this.nearMissCount += 1;
        this.score += 250;
        this.playerNitro = Math.min(100, this.playerNitro + 8);
      } else if (distSq > 90) {
        tr.nearMissed = false;
      }
    }

    // 3. Player vs Road Obstacles
    for (const obs of this.track.obstacles) {
      if (obs.hitCooldown > 0) {
        obs.hitCooldown = Math.max(0, obs.hitCooldown - 0.016);
        continue;
      }
      const distSq = pPos.distanceToSquared(obs.mesh.position);
      const hitRad = 1.35 + obs.radius;
      if (distSq < hitRad * hitRad) {
        obs.hitCooldown = 3.0;
        if (this.collisionCooldown <= 0) {
          this.playerSpeed *= obs.type === 'barrier' ? 0.52 : 0.78;
          this.playerHealth = Math.max(0, this.playerHealth - (obs.type === 'barrier' ? 12 : 6));
          this.collisionCount += 1;
          this.collisionCooldown = 0.65;
          this.cameraShake = obs.type === 'barrier' ? 0.6 : 0.3;
          soundEngine.playCollision(obs.type === 'barrier' ? 0.85 : 0.45);
          this.spawnParticles(obs.mesh.position, 14, true);
        }
      }
    }

    // 4. Player vs Nitro Recharge Pads
    for (const pad of this.track.nitroPads) {
      if (pad.cooldown > 0) continue;
      if (pPos.distanceToSquared(pad.mesh.position) < 9.5) {
        pad.cooldown = 6.0;
        pad.mesh.visible = false;
        this.playerNitro = Math.min(100, this.playerNitro + 35);
        this.score += 300;
        soundEngine.playPickup();
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.y -= 9.8 * dt;
      const ratio = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(ratio * 0.8);
    }
  }

  private updateCamera(dt: number): void {
    if (!this.track || !this.playerCar) return;
    this.track.getFrameAtT(this.playerT, _pos, _tan, _right);

    const carPos = this.playerCar.root.position;
    const speedRatio = Math.min(1.2, Math.abs(this.playerSpeed) / (this.currentCarSpec.topSpeedKmh / 3.6));
    const isNitro = this.input.nitro && this.playerNitro > 1.5 && this.playerSpeed > 8;

    // Show/hide roof/glass smoothly in cockpit view so windshield frame is clear
    const isCockpit = this.cameraMode === 'cockpit';

    if (isCockpit) {
      // Position inside driver seat looking forward over hood & steering wheel
      _camTargetPos
        .copy(carPos)
        .addScaledVector(_up, 1.18)
        .addScaledVector(_tan, -0.05);
      _camLookAt
        .copy(carPos)
        .addScaledVector(_up, 1.02)
        .addScaledVector(_tan, 18)
        .addScaledVector(_right, -Math.sin(this.playerHeading) * 14);

      this.camera.position.lerp(_camTargetPos, Math.min(1, dt * 24));
      this.camera.lookAt(_camLookAt);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 72 + speedRatio * 10 + (isNitro ? 6 : 0), 8, dt);
    } else {
      const distBack = this.cameraMode === 'far' ? 9.2 : 5.9;
      const heightUp = this.cameraMode === 'far' ? 3.85 : 2.38;

      _camTargetPos
        .copy(carPos)
        .addScaledVector(_tan, -distBack)
        .addScaledVector(_up, heightUp)
        .addScaledVector(_right, Math.sin(this.playerHeading) * 1.4);

      _camLookAt
        .copy(carPos)
        .addScaledVector(_tan, 10)
        .addScaledVector(_up, 1.15);

      const alpha = Math.min(1, 1 - Math.exp(-10.5 * dt));
      this.camera.position.lerp(_camTargetPos, alpha);
      this.camera.lookAt(_camLookAt);

      const targetFov = (this.cameraMode === 'far' ? 66 : 62) + speedRatio * 12 + (isNitro ? 7 : 0);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    }

    if (this.cameraShake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.55;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.4;
    }

    this.camera.updateProjectionMatrix();
  }

  private computePlayerPosition(): number {
    let pos = 1;
    for (const ai of this.aiRacers) {
      if (ai.totalProgress > this.playerTotalProgress) {
        pos += 1;
      }
    }
    return pos;
  }

  private finishRace(won: boolean, reason: string): void {
    this.mode = 'ended';
    soundEngine.setRacingActive(false);

    if (won) {
      soundEngine.playWinFanfare();
    } else {
      soundEngine.playGameOver();
    }

    const position = this.computePlayerPosition();
    const totalRacers = this.aiRacers.length + 1;
    const positionBonus = won ? Math.max(1000, (totalRacers + 1 - position) * 1200) : 0;
    const timeRemaining = Math.max(0, this.currentLevel.timeLimitSec - this.elapsedTime);
    const timeBonus = won ? Math.round(timeRemaining * 40) : 0;
    const cleanDrivingBonus = Math.max(0, 1000 - this.collisionCount * 150) + this.nearMissCount * 150;
    const levelMult = 1 + (this.currentLevel.id - 1) * 0.35;
    const finalScore = Math.round((this.score + positionBonus + timeBonus + cleanDrivingBonus) * levelMult);

    const isNewBestScore = finalScore > this.bestScore;
    if (isNewBestScore) {
      this.bestScore = finalScore;
    }

    const finalLapDuration = this.elapsedTime - this.lapStartTime;
    const bestLap =
      this.bestLapTime < Infinity
        ? Math.min(this.bestLapTime, finalLapDuration)
        : this.elapsedTime / Math.max(1, this.playerLap);

    this.emitTelemetry();
    this.onRaceFinish({
      won,
      reason,
      levelId: this.currentLevel.id,
      levelName: this.currentLevel.name,
      position,
      totalRacers,
      elapsedTime: this.elapsedTime,
      bestLapTime: bestLap,
      score: finalScore,
      positionBonus,
      timeBonus,
      cleanDrivingBonus,
      isNewBestScore,
      bestScore: this.bestScore,
    });
  }

  private emitTelemetry(): void {
    if (!this.track || !this.playerCar) return;
    const speedKmh = Math.round(Math.abs(this.playerSpeed) * 3.6);
    const gear = Math.min(6, Math.max(1, Math.floor(speedKmh / 54) + 1));
    const rpmRatio = speedKmh < 4 ? 0.15 : 0.25 + ((speedKmh % 54) / 54) * 0.75;
    const isNitroActive = this.input.nitro && this.playerNitro > 1.5 && this.playerSpeed > 8;
    const isDrifting = this.input.handbrake && Math.abs(this.playerSpeed) > 12;

    const minimapDots: MinimapDot[] = [];
    for (const ai of this.aiRacers) {
      this.track.getFrameAtT(ai.trackT, _aiPos, _aiTan, _aiRight);
      const pt = this.track.projectToMinimap(_aiPos);
      minimapDots.push({ x: pt.x, y: pt.y, isPlayer: false, color: '#38bdf8' });
    }
    const pPt = this.track.projectToMinimap(this.playerCar.root.position);
    minimapDots.push({ x: pPt.x, y: pPt.y, isPlayer: true, color: '#ef4444' });

    this.onTelemetry({
      speedKmh,
      maxSpeedKmh: this.currentCarSpec.topSpeedKmh,
      rpmRatio,
      gear,
      nitro: Math.round(this.playerNitro),
      isNitroActive,
      isDrifting,
      health: Math.round(this.playerHealth),
      lap: this.playerLap,
      totalLaps: this.currentLevel.laps,
      position: this.computePlayerPosition(),
      totalRacers: this.aiRacers.length + 1,
      elapsedTime: this.elapsedTime,
      remainingTime: Math.max(0, this.currentLevel.timeLimitSec - this.elapsedTime),
      score: Math.round(this.score),
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      cameraMode: this.cameraMode,
      wrongWay: Math.abs(this.playerHeading) > 1.25,
      nearMissCount: this.nearMissCount,
      minimapPath: this.track.minimapPath,
      minimapDots,
    });
  }

  private disposeObject3D(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    soundEngine.setRacingActive(false);

    this.clearAiAndTraffic();
    if (this.track) {
      this.disposeObject3D(this.track.group);
    }
    if (this.playerCar) {
      this.disposeObject3D(this.playerCar.root);
    }
    this.particlePoolGeo.dispose();
    this.sparkMat.dispose();
    this.smokeMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
