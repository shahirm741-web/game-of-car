import * as THREE from 'three';
import { LevelConfig } from '../types/game';
import {
  createBarrierTexture,
  createBuildingTexture,
  createChevronSignTexture,
  createGantryBannerTexture,
  createRoadTexture,
  createSkyDomeTexture,
  createWaterfallTexture,
} from './textures';

export interface TrackSample {
  t: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  curvature: number;
}

export interface RoadObstacle {
  id: number;
  t: number;
  laneOffset: number;
  radius: number;
  type: 'cone' | 'barrier';
  mesh: THREE.Group;
  hitCooldown: number;
}

export interface NitroPad {
  id: number;
  t: number;
  laneOffset: number;
  mesh: THREE.Group;
  cooldown: number;
}

export interface AnimatedScenery {
  helicopter: THREE.Group;
  heliMainRotor: THREE.Object3D;
  heliTailRotor: THREE.Object3D;
  balloons: { group: THREE.Group; basePos: THREE.Vector3; phase: number }[];
  waterfallTex: THREE.CanvasTexture | null;
  nitroPads: NitroPad[];
}

export interface BuiltTrack {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  totalLength: number;
  roadHalfWidth: number;
  samples: TrackSample[];
  obstacles: RoadObstacle[];
  nitroPads: NitroPad[];
  animated: AnimatedScenery;
  minimapPath: string;
  projectToMinimap: (worldPos: THREE.Vector3) => { x: number; y: number };
  getFrameAtT: (t: number, outPos: THREE.Vector3, outTangent: THREE.Vector3, outRight: THREE.Vector3) => void;
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);

function getLevelControlPoints(levelId: number): THREE.Vector3[] {
  if (levelId === 1) {
    // Coastal Sunset Circuit: sweeping oceanfront straight, coastal bends, alpine ridge climb
    return [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -180),
      new THREE.Vector3(45, 3, -340),
      new THREE.Vector3(170, 9, -430),
      new THREE.Vector3(330, 12, -390),
      new THREE.Vector3(430, 8, -250),
      new THREE.Vector3(410, 4, -80),
      new THREE.Vector3(310, 2, 40),
      new THREE.Vector3(360, 5, 190),
      new THREE.Vector3(270, 9, 320),
      new THREE.Vector3(110, 6, 330),
      new THREE.Vector3(15, 1, 210),
    ];
  }
  if (levelId === 2) {
    // Alpine Canyon Pass: fast straight into tunnel, technical hairpins, elevation sweep
    return [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -210),
      new THREE.Vector3(-85, 6, -370),
      new THREE.Vector3(-240, 14, -410),
      new THREE.Vector3(-370, 18, -290),
      new THREE.Vector3(-340, 12, -130),
      new THREE.Vector3(-210, 7, -40),
      new THREE.Vector3(-270, 10, 130),
      new THREE.Vector3(-190, 8, 290),
      new THREE.Vector3(-35, 3, 330),
      new THREE.Vector3(35, 1, 185),
    ];
  }
  // Level 3: Neon Metropolis Night: high-speed urban expressway with chicanes and broad sweeping turns
  return [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -230),
    new THREE.Vector3(90, 2, -390),
    new THREE.Vector3(260, 6, -450),
    new THREE.Vector3(420, 8, -340),
    new THREE.Vector3(440, 4, -150),
    new THREE.Vector3(300, 2, -20),
    new THREE.Vector3(390, 5, 140),
    new THREE.Vector3(310, 7, 320),
    new THREE.Vector3(140, 4, 380),
    new THREE.Vector3(-20, 1, 270),
    new THREE.Vector3(-10, 0, 135),
  ];
}

function buildRibbonGeometry(
  samples: TrackSample[],
  offsetLeft: number,
  offsetRight: number,
  heightLeft: number,
  heightRight: number,
  uvRepeatPerMeter: number,
  totalLength: number
): THREE.BufferGeometry {
  const count = samples.length;
  const positions = new Float32Array((count + 1) * 2 * 3);
  const uvs = new Float32Array((count + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= count; i++) {
    const s = samples[i % count];
    const vCoord = (i / count) * totalLength * uvRepeatPerMeter;

    const lx = s.position.x + s.right.x * offsetLeft;
    const ly = s.position.y + heightLeft;
    const lz = s.position.z + s.right.z * offsetLeft;

    const rx = s.position.x + s.right.x * offsetRight;
    const ry = s.position.y + heightRight;
    const rz = s.position.z + s.right.z * offsetRight;

    const vi = i * 6;
    positions[vi] = lx;
    positions[vi + 1] = ly;
    positions[vi + 2] = lz;
    positions[vi + 3] = rx;
    positions[vi + 4] = ry;
    positions[vi + 5] = rz;

    const ti = i * 4;
    uvs[ti] = 0;
    uvs[ti + 1] = vCoord;
    uvs[ti + 2] = 1;
    uvs[ti + 3] = vCoord;

    if (i < count) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildBarrierWallGeometry(
  samples: TrackSample[],
  sideOffset: number,
  width: number,
  height: number,
  totalLength: number
): THREE.BufferGeometry {
  const count = samples.length;
  // Build inner vertical face + top face + outer vertical face (3 quads per segment)
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const innerOff = sideOffset > 0 ? sideOffset - width / 2 : sideOffset + width / 2;
  const outerOff = sideOffset > 0 ? sideOffset + width / 2 : sideOffset - width / 2;
  const flip = sideOffset < 0;

  let vIdx = 0;
  for (let i = 0; i < count; i++) {
    const s0 = samples[i];
    const s1 = samples[(i + 1) % count];
    const v0 = (i / count) * totalLength * 0.14;
    const v1 = ((i + 1) / count) * totalLength * 0.14;

    const addQuad = (
      ax: number, ay: number, az: number,
      bx: number, by: number, bz: number,
      cx: number, cy: number, cz: number,
      dx: number, dy: number, dz: number
    ) => {
      verts.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
      uvs.push(0, v0, 1, v0, 0, v1, 1, v1);
      if (flip) {
        indices.push(vIdx, vIdx + 2, vIdx + 1, vIdx + 1, vIdx + 2, vIdx + 3);
      } else {
        indices.push(vIdx, vIdx + 1, vIdx + 2, vIdx + 1, vIdx + 3, vIdx + 2);
      }
      vIdx += 4;
    };

    const i0x = s0.position.x + s0.right.x * innerOff;
    const i0z = s0.position.z + s0.right.z * innerOff;
    const o0x = s0.position.x + s0.right.x * outerOff;
    const o0z = s0.position.z + s0.right.z * outerOff;

    const i1x = s1.position.x + s1.right.x * innerOff;
    const i1z = s1.position.z + s1.right.z * innerOff;
    const o1x = s1.position.x + s1.right.x * outerOff;
    const o1z = s1.position.z + s1.right.z * outerOff;

    const y0 = s0.position.y;
    const y1 = s1.position.y;

    // Inner face
    addQuad(i0x, y0, i0z, i0x, y0 + height, i0z, i1x, y1, i1z, i1x, y1 + height, i1z);
    // Top face
    addQuad(i0x, y0 + height, i0z, o0x, y0 + height, o0z, i1x, y1 + height, i1z, o1x, y1 + height, o1z);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildFinishGantry(anisotropy: number, label: string): THREE.Group {
  const gantry = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.8,
    roughness: 0.35,
  });

  // Left & Right Pillars
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9.5, 0.8), steelMat);
    pillar.position.set(side * 12.2, 4.75, 0);
    pillar.castShadow = true;
    gantry.add(pillar);

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.4), steelMat);
    base.position.set(side * 12.2, 0.45, 0);
    gantry.add(base);
  }

  // Overhead Truss Beam
  const beam = new THREE.Mesh(new THREE.BoxGeometry(25.6, 0.7, 0.9), steelMat);
  beam.position.set(0, 9.3, 0);
  beam.castShadow = true;
  gantry.add(beam);

  // Banner Board (front & back faces)
  const bannerTex = createGantryBannerTexture(label, anisotropy);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    emissive: 0xffffff,
    emissiveMap: bannerTex,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });
  const banner = new THREE.Mesh(new THREE.BoxGeometry(23.2, 2.7, 0.35), bannerMat);
  banner.position.set(0, 7.65, 0);
  gantry.add(banner);

  // Checkered road line strip at start/finish
  const checkerCanvas = document.createElement('canvas');
  checkerCanvas.width = 512;
  checkerCanvas.height = 64;
  const ctx = checkerCanvas.getContext('2d')!;
  for (let x = 0; x < 16; x++) {
    for (let y = 0; y < 2; y++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#f8fafc' : '#090d16';
      ctx.fillRect(x * 32, y * 32, 32, 32);
    }
  }
  const checkerTex = new THREE.CanvasTexture(checkerCanvas);
  checkerTex.colorSpace = THREE.SRGBColorSpace;
  checkerTex.anisotropy = anisotropy;
  const lineMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(21.4, 2.2),
    new THREE.MeshStandardMaterial({
      map: checkerTex,
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  lineMesh.rotation.x = -Math.PI / 2;
  lineMesh.position.set(0, 0.06, 0);
  gantry.add(lineMesh);

  return gantry;
}

function createConeMesh(): THREE.Group {
  const g = new THREE.Group();
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xf8fafc,
    emissiveIntensity: 0.25,
    roughness: 0.4,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.9), orangeMat);
  base.position.y = 0.05;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.1, 12), orangeMat);
  cone.position.y = 0.6;
  cone.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.26, 12), whiteMat);
  stripe.position.y = 0.68;
  g.add(base, cone, stripe);
  return g;
}

function createObstacleBarrierMesh(): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

  for (const sx of [-1.05, 1.05]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.6), darkMat);
    leg.position.set(sx, 0.525, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.48, 0.22),
      i % 2 === 0 ? redMat : whiteMat
    );
    seg.position.set(-1.04 + i * 0.52, 0.88, 0);
    seg.castShadow = true;
    g.add(seg);
  }
  return g;
}

function createNitroPadMesh(): THREE.Group {
  const g = new THREE.Group();
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.8,
    roughness: 0.25,
    transparent: true,
    opacity: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const base = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.4), padMat);
  base.rotation.x = -Math.PI / 2;
  base.position.y = 0.065;
  g.add(base);

  // Floating glowing crystal canister above pad
  const canister = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.55, 0),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 2.0,
      roughness: 0.2,
      metalness: 0.4,
    })
  );
  canister.position.y = 1.15;
  g.add(canister);
  return g;
}

export function buildTrack(level: LevelConfig, anisotropy: number): BuiltTrack {
  const group = new THREE.Group();
  const isNight = level.theme === 'night';
  const roadHalfWidth = 11.0;

  // 1. Curve & Samples
  const controlPts = getLevelControlPoints(level.id);
  const curve = new THREE.CatmullRomCurve3(controlPts, true, 'catmullrom', 0.5);
  const totalLength = curve.getLength();
  const sampleCount = 640;
  const samples: TrackSample[] = [];

  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleCount;
    const position = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, WORLD_UP).normalize();
    const up = new THREE.Vector3().crossVectors(right, tangent).normalize();
    samples.push({ t, position, tangent, right, up, curvature: 0 });
  }

  for (let i = 0; i < sampleCount; i++) {
    const prev = samples[(i - 2 + sampleCount) % sampleCount];
    const next = samples[(i + 2) % sampleCount];
    samples[i].curvature = prev.tangent.angleTo(next.tangent);
  }

  const getFrameAtT = (
    tInput: number,
    outPos: THREE.Vector3,
    outTangent: THREE.Vector3,
    outRight: THREE.Vector3
  ) => {
    const t = ((tInput % 1) + 1) % 1;
    const fIdx = t * sampleCount;
    const i0 = Math.floor(fIdx) % sampleCount;
    const i1 = (i0 + 1) % sampleCount;
    const alpha = fIdx - Math.floor(fIdx);
    const s0 = samples[i0];
    const s1 = samples[i1];
    outPos.lerpVectors(s0.position, s1.position, alpha);
    outTangent.lerpVectors(s0.tangent, s1.tangent, alpha).normalize();
    outRight.crossVectors(outTangent, WORLD_UP).normalize();
  };

  // Compute Minimap SVG Path
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const s of samples) {
    if (s.position.x < minX) minX = s.position.x;
    if (s.position.x > maxX) maxX = s.position.x;
    if (s.position.z < minZ) minZ = s.position.z;
    if (s.position.z > maxZ) maxZ = s.position.z;
  }
  const span = Math.max(maxX - minX, maxZ - minZ) || 1;
  const pad = 10;
  const projectToMinimap = (worldPos: THREE.Vector3) => ({
    x: pad + ((worldPos.x - minX) / span) * (100 - pad * 2),
    y: pad + ((worldPos.z - minZ) / span) * (100 - pad * 2),
  });

  const pathPts: string[] = [];
  for (let i = 0; i < sampleCount; i += 6) {
    const p = projectToMinimap(samples[i].position);
    pathPts.push(`${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`);
  }
  pathPts.push('Z');
  const minimapPath = pathPts.join(' ');

  // 2. Sky Dome
  const skyTex = createSkyDomeTexture(level.theme);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(1400, 32, 20),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  group.add(skyDome);

  // Sun / Moon Disc
  if (level.theme !== 'night') {
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(46, 24),
      new THREE.MeshBasicMaterial({
        color: level.theme === 'sunset' ? 0xfef08a : 0xffffff,
        fog: false,
      })
    );
    sunDisc.position.set(580, level.theme === 'sunset' ? 160 : 420, -680);
    sunDisc.lookAt(0, 0, 0);
    group.add(sunDisc);
  }

  // 3. Ground Terrain & Ocean Water
  const groundColor =
    level.theme === 'sunset' ? 0x3b4d3b : level.theme === 'alpine' ? 0x2f5233 : 0x0f172a;
  const groundPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3200, 3200),
    new THREE.MeshStandardMaterial({ color: groundColor, roughness: 0.95, metalness: 0.02 })
  );
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.y = -0.45;
  groundPlane.receiveShadow = true;
  group.add(groundPlane);

  if (level.theme === 'sunset' || level.theme === 'alpine') {
    const waterPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2400, 3200),
      new THREE.MeshStandardMaterial({
        color: level.theme === 'sunset' ? 0x0c4a6e : 0x0284c7,
        roughness: 0.16,
        metalness: 0.72,
      })
    );
    waterPlane.rotation.x = -Math.PI / 2;
    waterPlane.position.set(level.theme === 'sunset' ? 1320 : -1320, -0.25, 0);
    group.add(waterPlane);

    // Sailboats on the ocean
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
    for (let b = 0; b < 4; b++) {
      const boat = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 9), hullMat);
      hull.position.y = 0.7;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 12, 8), hullMat);
      mast.position.y = 6.5;
      const sail = new THREE.Mesh(new THREE.ConeGeometry(3.6, 10, 3), sailMat);
      sail.position.set(0, 6.2, 0.5);
      boat.add(hull, mast, sail);
      const bx = level.theme === 'sunset' ? 560 + b * 110 : -560 - b * 110;
      const bz = -340 + b * 210;
      boat.position.set(bx, -0.2, bz);
      boat.rotation.y = b * 0.7;
      group.add(boat);
    }
  }

  // 4. Asphalt Road Ribbon + Shoulders + Jersey Barriers
  const roadTex = createRoadTexture(anisotropy, isNight);
  const roadGeo = buildRibbonGeometry(samples, -roadHalfWidth, roadHalfWidth, 0.04, 0.04, 0.045, totalLength);
  const roadMesh = new THREE.Mesh(
    roadGeo,
    new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: isNight ? 0.55 : 0.78,
      metalness: isNight ? 0.18 : 0.05,
    })
  );
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Gravel/grass shoulders flanking the road
  const shoulderMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x1e293b : 0x475569,
    roughness: 0.9,
  });
  group.add(
    new THREE.Mesh(buildRibbonGeometry(samples, -roadHalfWidth - 3.5, -roadHalfWidth, 0.01, 0.03, 0.05, totalLength), shoulderMat),
    new THREE.Mesh(buildRibbonGeometry(samples, roadHalfWidth, roadHalfWidth + 3.5, 0.03, 0.01, 0.05, totalLength), shoulderMat)
  );

  // Red/White Jersey Barriers along both edges
  const barrierTex = createBarrierTexture(anisotropy);
  const barrierMat = new THREE.MeshStandardMaterial({
    map: barrierTex,
    roughness: 0.55,
    metalness: 0.1,
  });
  group.add(
    new THREE.Mesh(buildBarrierWallGeometry(samples, -roadHalfWidth - 0.55, 0.65, 1.05, totalLength), barrierMat),
    new THREE.Mesh(buildBarrierWallGeometry(samples, roadHalfWidth + 0.55, 0.65, 1.05, totalLength), barrierMat)
  );

  // 5. Start/Finish Gantry at t = 0
  const startGantry = buildFinishGantry(anisotropy, 'FINISH');
  const s0 = samples[0];
  startGantry.position.copy(s0.position);
  const gMat = new THREE.Matrix4().makeBasis(s0.right, WORLD_UP, s0.tangent.clone().negate());
  startGantry.quaternion.setFromRotationMatrix(gMat);
  group.add(startGantry);

  // Second "RACING" Gantry halfway around the track before the tunnel
  const tunnelStartIdx = Math.floor(sampleCount * 0.42);
  const tunnelEndIdx = Math.floor(sampleCount * 0.49);
  const sPreTunnel = samples[tunnelStartIdx - 6];
  const racingGantry = buildFinishGantry(anisotropy, 'ULTIMATE RACING');
  racingGantry.position.copy(sPreTunnel.position);
  racingGantry.quaternion.setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(sPreTunnel.right, WORLD_UP, sPreTunnel.tangent.clone().negate())
  );
  group.add(racingGantry);

  // 6. Mountain Tunnel Segment (t = 0.42..0.49)
  const tunnelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const tunnelLightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (let i = tunnelStartIdx; i <= tunnelEndIdx; i += 2) {
    const s = samples[i];
    const next = samples[(i + 2) % sampleCount];
    const segLen = s.position.distanceTo(next.position) + 1.2;
    const arch = new THREE.Mesh(
      new THREE.CylinderGeometry(12.6, 12.6, segLen, 16, 1, true, 0, Math.PI),
      tunnelMat
    );
    // Cylinder default axis is Y, open arc 0..PI around Y
    const archHolder = new THREE.Group();
    archHolder.position.copy(s.position);
    archHolder.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(s.right, WORLD_UP, s.tangent.clone().negate())
    );
    arch.rotation.x = Math.PI / 2;
    arch.rotation.z = Math.PI / 2;
    archHolder.add(arch);

    if (i % 4 === 0) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 1.4), tunnelLightMat);
      strip.position.set(0, 11.4, 0);
      archHolder.add(strip);
    }
    group.add(archHolder);
  }

  // 7. Yellow Chevron Curve Warning Signs
  const chevronTex = createChevronSignTexture(anisotropy);
  const chevronMat = new THREE.MeshStandardMaterial({
    map: chevronTex,
    emissive: 0xeab308,
    emissiveIntensity: isNight ? 0.35 : 0.08,
    roughness: 0.4,
  });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.4 });
  for (let i = 15; i < sampleCount - 15; i += 10) {
    if (samples[i].curvature > 0.14) {
      const s = samples[i];
      const signGroup = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 8), postMat);
      post.position.y = 1.2;
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 0.12), chevronMat);
      board.position.y = 2.6;
      signGroup.add(post, board);

      const signSide = i % 20 === 0 ? 1 : -1;
      signGroup.position.copy(s.position).addScaledVector(s.right, signSide * (roadHalfWidth + 1.8));
      signGroup.quaternion.setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(s.right, WORLD_UP, s.tangent.clone().negate())
      );
      group.add(signGroup);
    }
  }

  // 8. Helper to check minimum distance from any track sample
  const isClearOfTrack = (x: number, z: number, minDist: number) => {
    const minDistSq = minDist * minDist;
    for (let i = 0; i < sampleCount; i += 3) {
      const dx = samples[i].position.x - x;
      const dz = samples[i].position.z - z;
      if (dx * dx + dz * dz < minDistSq) return false;
    }
    return true;
  };

  // 9. Instanced Trees (Pine & Palm)
  const treePositions: { x: number; y: number; z: number; scale: number; isPalm: boolean }[] = [];
  for (let i = 0; i < 340; i++) {
    const angle = Math.random() * Math.PI * 2;
    const rad = 40 + Math.random() * 520;
    const tx = Math.cos(angle) * rad + (level.id === 2 ? -180 : 180);
    const tz = Math.sin(angle) * rad - 40;
    if (isClearOfTrack(tx, tz, 20)) {
      const isPalm = level.theme === 'sunset' && tx > 120;
      treePositions.push({ x: tx, y: -0.4, z: tz, scale: 0.85 + Math.random() * 0.45, isPalm });
    }
  }

  const pineList = treePositions.filter((t) => !t.isPalm);
  const palmList = treePositions.filter((t) => t.isPalm);
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  if (pineList.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.45, 0.65, 3.6, 7);
    trunkGeo.translate(0, 1.8, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, pineList.length);

    const coneGeo = new THREE.ConeGeometry(3.2, 8.8, 8);
    coneGeo.translate(0, 6.8, 0);
    const foliageMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x14532d : 0x166534,
      roughness: 0.85,
    });
    const foliageInst = new THREE.InstancedMesh(coneGeo, foliageMat, pineList.length);
    foliageInst.castShadow = true;

    pineList.forEach((p, idx) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);
      foliageInst.setMatrixAt(idx, dummy.matrix);
      colorTmp.setHSL(0.35 + (Math.random() - 0.5) * 0.05, 0.55, isNight ? 0.22 : 0.34);
      foliageInst.setColorAt(idx, colorTmp);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    foliageInst.instanceMatrix.needsUpdate = true;
    if (foliageInst.instanceColor) foliageInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    foliageInst.computeBoundingSphere();
    group.add(trunkInst, foliageInst);
  }

  if (palmList.length > 0) {
    const palmTrunkGeo = new THREE.CylinderGeometry(0.32, 0.52, 9.5, 7);
    palmTrunkGeo.translate(0, 4.75, 0);
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 });
    const palmTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmList.length);

    const crownGeo = new THREE.ConeGeometry(4.2, 2.2, 7);
    crownGeo.translate(0, 9.4, 0);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78 });
    const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, palmList.length);

    palmList.forEach((p, idx) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set((Math.random() - 0.5) * 0.1, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.1);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      palmTrunkInst.setMatrixAt(idx, dummy.matrix);
      crownInst.setMatrixAt(idx, dummy.matrix);
    });
    palmTrunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    palmTrunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    group.add(palmTrunkInst, crownInst);
  }

  // 10. Distant Snow-Capped Alpine Mountains
  const mtnMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x1e293b : 0x475569,
    roughness: 0.92,
    flatShading: true,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x94a3b8 : 0xf8fafc,
    roughness: 0.75,
    flatShading: true,
  });
  for (let m = 0; m < 26; m++) {
    const angle = (m / 26) * Math.PI * 2;
    const dist = 740 + (m % 3) * 140;
    const height = 130 + (m % 4) * 55;
    const radius = 110 + (m % 3) * 35;

    const mtnGroup = new THREE.Group();
    const baseCone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 6), mtnMat);
    baseCone.position.y = height / 2 - 2;
    const snowCap = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.38, height * 0.36, 6), snowMat);
    snowCap.position.y = height * 0.82 - 2;
    mtnGroup.add(baseCone, snowCap);
    mtnGroup.position.set(Math.cos(angle) * dist + 140, 0, Math.sin(angle) * dist);
    mtnGroup.rotation.y = m * 0.6;
    group.add(mtnGroup);
  }

  // 11. Cliff & Animated Waterfall (Levels 1 & 2)
  let waterfallTex: THREE.CanvasTexture | null = null;
  if (level.theme !== 'night') {
    const cliffSample = samples[Math.floor(sampleCount * 0.16)];
    const cliffOffset = level.theme === 'sunset' ? -58 : 58;
    const cliffPos = cliffSample.position.clone().addScaledVector(cliffSample.right, cliffOffset);

    const cliffMesh = new THREE.Mesh(
      new THREE.ConeGeometry(48, 84, 7),
      new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.92, flatShading: true })
    );
    cliffMesh.position.set(cliffPos.x, 38, cliffPos.z);
    group.add(cliffMesh);

    waterfallTex = createWaterfallTexture(anisotropy);
    const waterfallMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 62),
      new THREE.MeshBasicMaterial({
        map: waterfallTex,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      })
    );
    waterfallMesh.position.set(
      cliffPos.x + (cliffOffset < 0 ? 18 : -18),
      30,
      cliffPos.z + 8
    );
    waterfallMesh.lookAt(cliffSample.position.x, 24, cliffSample.position.z);
    group.add(waterfallMesh);
  }

  // 12. Buildings & Skyline
  const bldgTex1 = createBuildingTexture(isNight, 0, anisotropy);
  const bldgTex2 = createBuildingTexture(isNight, 25, anisotropy);
  const bldgMat1 = new THREE.MeshStandardMaterial({
    map: bldgTex1,
    emissive: isNight ? 0xffffff : 0x000000,
    emissiveMap: isNight ? bldgTex1 : null,
    emissiveIntensity: isNight ? 0.65 : 0,
    roughness: 0.55,
  });
  const bldgMat2 = new THREE.MeshStandardMaterial({
    map: bldgTex2,
    emissive: isNight ? 0xffffff : 0x000000,
    emissiveMap: isNight ? bldgTex2 : null,
    emissiveIntensity: isNight ? 0.65 : 0,
    roughness: 0.55,
  });

  const buildingCount = isNight ? 68 : 26;
  for (let b = 0; b < buildingCount; b++) {
    const angle = (b / buildingCount) * Math.PI * 2 + Math.random() * 0.15;
    const rad = isNight ? 65 + Math.random() * 340 : 120 + Math.random() * 300;
    const bx = Math.cos(angle) * rad + (level.id === 2 ? -160 : 180);
    const bz = Math.sin(angle) * rad - 40;
    if (isClearOfTrack(bx, bz, 26)) {
      const w = 14 + Math.random() * 18;
      const d = 14 + Math.random() * 18;
      const h = (isNight ? 36 : 22) + Math.random() * (isNight ? 95 : 44);
      const bldg = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        b % 2 === 0 ? bldgMat1 : bldgMat2
      );
      bldg.position.set(bx, h / 2 - 0.5, bz);
      bldg.castShadow = !isNight;
      bldg.receiveShadow = true;
      group.add(bldg);
    }
  }

  // Night streetlamps along road edges
  if (isNight) {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let i = 0; i < sampleCount; i += 16) {
      const s = samples[i];
      for (const side of [-1, 1]) {
        const lamp = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7.5, 6), poleMat);
        pole.position.y = 3.75;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.16), poleMat);
        arm.position.set(-side * 1.0, 7.4, 0);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.35), bulbMat);
        bulb.position.set(-side * 1.9, 7.28, 0);
        lamp.add(pole, arm, bulb);
        lamp.position.copy(s.position).addScaledVector(s.right, side * (roadHalfWidth + 1.5));
        lamp.quaternion.setFromRotationMatrix(
          new THREE.Matrix4().makeBasis(s.right, WORLD_UP, s.tangent.clone().negate())
        );
        group.add(lamp);
      }
    }
  }

  // 13. Circling Helicopter & Hot Air Balloons
  const helicopter = new THREE.Group();
  const heliBodyMat = new THREE.MeshStandardMaterial({
    color: level.theme === 'alpine' ? 0xeab308 : 0xe2e8f0,
    metalness: 0.5,
    roughness: 0.3,
  });
  const heliGlassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.7 });
  const cabin = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 12), heliBodyMat);
  cabin.scale.set(1, 0.85, 1.8);
  const cockpitGlass = new THREE.Mesh(new THREE.SphereGeometry(1.55, 12, 10), heliGlassMat);
  cockpitGlass.position.set(0, 0.2, -1.2);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 5.5, 8), heliBodyMat);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0, 0.3, 4.2);

  const heliMainRotor = new THREE.Group();
  heliMainRotor.position.set(0, 1.9, 0);
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.08, 0.45), heliGlassMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 10.5), heliGlassMat);
  heliMainRotor.add(blade1, blade2);

  const heliTailRotor = new THREE.Group();
  heliTailRotor.position.set(0.35, 0.4, 6.7);
  const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.0, 0.25), heliGlassMat);
  heliTailRotor.add(tBlade);

  helicopter.add(cabin, cockpitGlass, tail, heliMainRotor, heliTailRotor);
  helicopter.position.set(80, 68, -220);
  group.add(helicopter);

  const balloons: { group: THREE.Group; basePos: THREE.Vector3; phase: number }[] = [];
  if (level.theme !== 'night') {
    const balloonColors = [0xef4444, 0xf59e0b, 0x3b82f6];
    for (let i = 0; i < 3; i++) {
      const bg = new THREE.Group();
      const env = new THREE.Mesh(
        new THREE.SphereGeometry(6.5, 14, 12),
        new THREE.MeshStandardMaterial({ color: balloonColors[i], roughness: 0.6 })
      );
      env.scale.set(1, 1.25, 1);
      const basket = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.8, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
      );
      basket.position.y = -9.5;
      bg.add(env, basket);
      const basePos = new THREE.Vector3(120 + i * 165, 82 + i * 14, -320 + i * 110);
      bg.position.copy(basePos);
      group.add(bg);
      balloons.push({ group: bg, basePos, phase: i * 2.1 });
    }
  }

  // 14. Road Obstacles (Cones & Construction Barricades)
  const obstacles: RoadObstacle[] = [];
  const laneChoices = [-7.2, -2.8, 2.8, 7.2];
  const obsPos = new THREE.Vector3();
  const obsTan = new THREE.Vector3();
  const obsRight = new THREE.Vector3();

  for (let i = 0; i < level.obstacleCount; i++) {
    // Avoid start grid area (0..0.06 and 0.94..1.0)
    const t = 0.08 + (i / level.obstacleCount) * 0.85;
    const laneOffset = laneChoices[(i * 3 + level.id) % laneChoices.length];
    const type: 'cone' | 'barrier' = i % 3 === 0 ? 'barrier' : 'cone';
    const mesh = type === 'barrier' ? createObstacleBarrierMesh() : createConeMesh();

    getFrameAtT(t, obsPos, obsTan, obsRight);
    mesh.position.copy(obsPos).addScaledVector(obsRight, laneOffset);
    mesh.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(obsRight, WORLD_UP, obsTan.clone().negate())
    );
    group.add(mesh);

    obstacles.push({
      id: i,
      t,
      laneOffset,
      radius: type === 'barrier' ? 1.55 : 0.75,
      type,
      mesh,
      hitCooldown: 0,
    });
  }

  // 15. Nitro Recharge Pads
  const nitroPads: NitroPad[] = [];
  for (let i = 0; i < level.nitroPadCount; i++) {
    const t = 0.09 + (i / level.nitroPadCount) * 0.84;
    // Place on a lane different from obstacles
    const laneOffset = laneChoices[(i * 3 + level.id + 2) % laneChoices.length];
    const mesh = createNitroPadMesh();
    getFrameAtT(t, obsPos, obsTan, obsRight);
    mesh.position.copy(obsPos).addScaledVector(obsRight, laneOffset);
    mesh.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(obsRight, WORLD_UP, obsTan.clone().negate())
    );
    group.add(mesh);

    nitroPads.push({
      id: i,
      t,
      laneOffset,
      mesh,
      cooldown: 0,
    });
  }

  return {
    group,
    curve,
    totalLength,
    roadHalfWidth,
    samples,
    obstacles,
    nitroPads,
    animated: {
      helicopter,
      heliMainRotor,
      heliTailRotor,
      balloons,
      waterfallTex,
      nitroPads,
    },
    minimapPath,
    projectToMinimap,
    getFrameAtT,
  };
}
