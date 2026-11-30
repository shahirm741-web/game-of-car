import * as THREE from 'three';
import { CarSpec } from '../types/game';
import { createContactShadowTexture, createLicensePlateTexture } from './textures';

export interface BuiltSupercar {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Group[];
  frontWheelPivots: THREE.Group[];
  steeringWheel: THREE.Group;
  brakeMat: THREE.MeshStandardMaterial;
  nitroFlames: THREE.Mesh[];
  headlightGlow: THREE.MeshStandardMaterial;
  paintMaterials: THREE.MeshPhysicalMaterial[];
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
let sharedPlateTex: THREE.CanvasTexture | null = null;

function getShadowTexture(): THREE.CanvasTexture {
  if (!sharedShadowTex) sharedShadowTex = createContactShadowTexture();
  return sharedShadowTex;
}

function getPlateTexture(): THREE.CanvasTexture {
  if (!sharedPlateTex) sharedPlateTex = createLicensePlateTexture();
  return sharedPlateTex;
}

function createWheelAssembly(radius: number, width: number, caliperColor: number): THREE.Group {
  const wheelGroup = new THREE.Group();

  // Tire (cylinder rotated along X)
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15181e,
    roughness: 0.85,
    metalness: 0.08,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  // Alloy Rim Barrel
  const rimGeo = new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width * 1.02, 20);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.22,
    metalness: 0.9,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheelGroup.add(rim);

  // Dark inner brake hub
  const hubGeo = new THREE.CylinderGeometry(radius * 0.45, radius * 0.45, width * 1.04, 16);
  hubGeo.rotateZ(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.75,
  });
  wheelGroup.add(new THREE.Mesh(hubGeo, hubMat));

  // 5-Spoke alloy pattern on both sides
  const spokeGeo = new THREE.BoxGeometry(width * 1.06, radius * 1.24, radius * 0.11);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i * Math.PI) / 5;
    wheelGroup.add(spoke);
  }

  // Center lock cap
  const capGeo = new THREE.CylinderGeometry(radius * 0.14, radius * 0.14, width * 1.09, 12);
  capGeo.rotateZ(Math.PI / 2);
  const capMat = new THREE.MeshStandardMaterial({
    color: caliperColor,
    roughness: 0.3,
    metalness: 0.7,
  });
  wheelGroup.add(new THREE.Mesh(capGeo, capMat));

  return wheelGroup;
}

export function buildSupercar(
  spec: CarSpec,
  primaryHex: string,
  accentHex = '#111827',
  isSoftwareGl = false
): BuiltSupercar {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const primaryColor = new THREE.Color(primaryHex);
  const accentColor = new THREE.Color(accentHex);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: primaryColor,
    metalness: 0.72,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const secondaryPaintMat = new THREE.MeshPhysicalMaterial({
    color: accentColor,
    metalness: 0.55,
    roughness: 0.32,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x151922,
    roughness: 0.68,
    metalness: 0.2,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.94,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.1,
    roughness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.52 : 0.44,
    depthWrite: false,
  });

  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0xff1e1e,
    emissive: 0xdc2626,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.1,
  });

  const headlightGlow = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  // Ground contact shadow plane (prevents floating)
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.75, 5.2),
    new THREE.MeshBasicMaterial({
      map: getShadowTexture(),
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  // 1. Sculpted Side Profile Extruded Lower Chassis
  const profile = new THREE.Shape();
  // X in shape = Z in car space (front -2.25 to rear +2.25), Y in shape = height
  profile.moveTo(-2.22, 0.26);
  profile.lineTo(-2.12, 0.52);
  profile.lineTo(-1.35, 0.72);
  profile.lineTo(-0.55, 0.78);
  profile.lineTo(0.95, 0.82);
  profile.lineTo(2.05, 0.86);
  profile.lineTo(2.22, 0.66);
  profile.lineTo(2.18, 0.28);
  profile.closePath();

  const bodyWidth = spec.aeroStyle === 'proto' ? 1.98 : 1.92;
  const chassisGeo = new THREE.ExtrudeGeometry(profile, {
    depth: bodyWidth,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 3,
  });
  chassisGeo.translate(0, 0, -bodyWidth / 2);
  // Rotate so shape's X aligns with car Z, extrusion along X
  chassisGeo.rotateY(Math.PI / 2);
  const chassis = new THREE.Mesh(chassisGeo, paintMat);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // 2. Front Splitter & Side Skirts (Carbon)
  const splitterGeo = new THREE.BoxGeometry(bodyWidth + 0.18, 0.07, 0.62);
  const splitter = new THREE.Mesh(splitterGeo, carbonMat);
  splitter.position.set(0, 0.21, -2.06);
  splitter.castShadow = true;
  bodyGroup.add(splitter);

  const skirtGeo = new THREE.BoxGeometry(bodyWidth + 0.2, 0.1, 2.75);
  const skirt = new THREE.Mesh(skirtGeo, carbonMat);
  skirt.position.set(0, 0.23, 0.02);
  bodyGroup.add(skirt);

  // 3. Rear Diffuser + Fins
  const diffuserGeo = new THREE.BoxGeometry(bodyWidth + 0.06, 0.22, 0.42);
  const diffuser = new THREE.Mesh(diffuserGeo, carbonMat);
  diffuser.position.set(0, 0.3, 2.12);
  bodyGroup.add(diffuser);

  for (let fx = -0.6; fx <= 0.61; fx += 0.3) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.38), carbonMat);
    fin.position.set(fx, 0.28, 2.18);
    bodyGroup.add(fin);
  }

  // 4. Sculpted Cabin / Canopy + Interior Cockpit
  const cabinHeight = spec.aeroStyle === 'spyder' ? 0.38 : 0.46;
  const canopyProfile = new THREE.Shape();
  canopyProfile.moveTo(-1.05, 0.74);
  canopyProfile.lineTo(-0.35, 0.74 + cabinHeight);
  canopyProfile.lineTo(0.65, 0.74 + cabinHeight * 0.94);
  canopyProfile.lineTo(1.55, 0.8);
  canopyProfile.lineTo(1.55, 0.72);
  canopyProfile.closePath();

  const canopyWidth = 1.38;
  const canopyGeo = new THREE.ExtrudeGeometry(canopyProfile, {
    depth: canopyWidth,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  canopyGeo.translate(0, 0, -canopyWidth / 2);
  canopyGeo.rotateY(Math.PI / 2);
  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  canopy.renderOrder = 2;
  bodyGroup.add(canopy);

  // Roof / Center Spine (painted or carbon)
  if (spec.aeroStyle !== 'spyder') {
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.06, 1.06),
      spec.aeroStyle === 'hyper' ? carbonMat : paintMat
    );
    roof.position.set(0, 0.74 + cabinHeight + 0.02, 0.14);
    roof.castShadow = true;
    bodyGroup.add(roof);
  }

  // Interior Dashboard & Steering Wheel (visible in First-Person Cockpit camera!)
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.18, 0.42), carbonMat);
  dash.position.set(0, 0.78, -0.58);
  bodyGroup.add(dash);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 0.86, -0.38);
  steeringWheel.rotation.x = -0.25;
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 24), carbonMat);
  const centerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12), secondaryPaintMat);
  centerHub.rotation.x = Math.PI / 2;
  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.02), chromeMat);
  steeringWheel.add(rimRing, centerHub, crossBar);
  bodyGroup.add(steeringWheel);

  // 5. Side Air Intakes & Mirrors
  for (const side of [-1, 1]) {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.95), carbonMat);
    intake.position.set(side * (bodyWidth / 2 + 0.06), 0.52, 0.55);
    bodyGroup.add(intake);

    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.08), carbonMat);
    mirrorArm.position.set(side * (bodyWidth / 2 + 0.06), 0.78, -0.45);
    bodyGroup.add(mirrorArm);

    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.14), paintMat);
    mirrorCap.position.set(side * (bodyWidth / 2 + 0.16), 0.8, -0.43);
    bodyGroup.add(mirrorCap);
  }

  // 6. Aero Variants (Hood Vents, Roof Scoop / Shark Fin, Rear GT Wing)
  const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 1.35), secondaryPaintMat);
  hoodStripe.position.set(0, 0.72, -1.22);
  hoodStripe.rotation.x = -0.14;
  bodyGroup.add(hoodStripe);

  if (spec.aeroStyle === 'hyper' || spec.aeroStyle === 'proto') {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.65), carbonMat);
    scoop.position.set(0, 1.24, 0.35);
    bodyGroup.add(scoop);
  }
  if (spec.aeroStyle === 'proto') {
    const sharkFin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.95), paintMat);
    sharkFin.position.set(0, 1.15, 1.12);
    bodyGroup.add(sharkFin);
  }

  // Rear Wing Spoiler
  const wingHeight = spec.aeroStyle === 'spyder' ? 0.98 : 1.12;
  const wingSpan = spec.aeroStyle === 'proto' ? 2.18 : 2.04;
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(wingSpan, 0.05, 0.32), carbonMat);
  wingBlade.position.set(0, wingHeight, 2.02);
  wingBlade.rotation.x = 0.08;
  wingBlade.castShadow = true;
  bodyGroup.add(wingBlade);

  for (const side of [-1, 1]) {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.38), paintMat);
    endplate.position.set(side * (wingSpan / 2), wingHeight - 0.02, 2.02);
    bodyGroup.add(endplate);

    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, wingHeight - 0.82, 0.14), carbonMat);
    strut.position.set(side * 0.45, 0.82 + (wingHeight - 0.82) / 2, 1.98);
    bodyGroup.add(strut);
  }

  // 7. Headlights, Taillights, License Plate & Twin Dual Exhausts
  for (const side of [-1, 1]) {
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.18), headlightGlow);
    headlight.position.set(side * 0.68, 0.5, -2.14);
    headlight.rotation.y = side * 0.22;
    bodyGroup.add(headlight);

    const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.08), brakeMat);
    taillight.position.set(side * 0.66, 0.66, 2.23);
    bodyGroup.add(taillight);
  }

  // Rear grille mesh panel + License Plate
  const rearGrille = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.28, 0.06), carbonMat);
  rearGrille.position.set(0, 0.56, 2.21);
  bodyGroup.add(rearGrille);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.14),
    new THREE.MeshBasicMaterial({ map: getPlateTexture() })
  );
  plate.position.set(0, 0.52, 2.25);
  bodyGroup.add(plate);

  // Quad Exhaust Pipes + Nitro Flames
  const nitroFlames: THREE.Mesh[] = [];
  const flameGeo = new THREE.ConeGeometry(0.11, 0.85, 12);
  flameGeo.rotateX(Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.9,
  });

  const exhaustOffsets = [-0.62, -0.44, 0.44, 0.62];
  exhaustOffsets.forEach((ex, idx) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.18, 12), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.29, 2.28);
    bodyGroup.add(pipe);

    if (idx === 0 || idx === 3) {
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(ex > 0 ? 0.53 : -0.53, 0.29, 2.75);
      flame.visible = false;
      bodyGroup.add(flame);
      nitroFlames.push(flame);
    }
  });

  // 8. 4 Wheels (Front wheels inside steering pivots!)
  const wheelRadius = 0.36;
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  const wheelConfigs = [
    { x: -0.96, z: -1.36, isFront: true, width: 0.28 },
    { x: 0.96, z: -1.36, isFront: true, width: 0.28 },
    { x: -1.0, z: 1.38, isFront: false, width: 0.34 },
    { x: 1.0, z: 1.38, isFront: false, width: 0.34 },
  ];

  for (const cfg of wheelConfigs) {
    const pivot = new THREE.Group();
    pivot.position.set(cfg.x, wheelRadius, cfg.z);
    const wheel = createWheelAssembly(wheelRadius, cfg.width, primaryColor.getHex());
    pivot.add(wheel);
    root.add(pivot);
    wheels.push(wheel);
    if (cfg.isFront) {
      frontWheelPivots.push(pivot);
    }
  }

  return {
    root,
    bodyGroup,
    wheels,
    frontWheelPivots,
    steeringWheel,
    brakeMat,
    nitroFlames,
    headlightGlow,
    paintMaterials: [paintMat],
  };
}

export function buildTrafficCar(
  variant: 'sedan' | 'suv' | 'truck',
  colorHex: number
): { root: THREE.Group; wheels: THREE.Group[] } {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.42,
    metalness: 0.35,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.15,
    metalness: 0.5,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.8,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0x991b1b,
    emissiveIntensity: 0.9,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.2,
  });

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, variant === 'truck' ? 6.4 : 4.8),
    new THREE.MeshBasicMaterial({
      map: getShadowTexture(),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  if (variant === 'truck') {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.8, 1.8), bodyMat);
    cab.position.set(0, 1.2, -1.75);
    cab.castShadow = true;
    root.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.1), glassMat);
    windshield.position.set(0, 1.55, -2.63);
    root.add(windshield);

    const cargoMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.25, 2.25, 3.85), cargoMat);
    cargo.position.set(0, 1.55, 0.95);
    cargo.castShadow = true;
    root.add(cargo);
  } else {
    const h = variant === 'suv' ? 0.68 : 0.54;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.92, h, 4.35), bodyMat);
    lower.position.set(0, 0.34 + h / 2, 0);
    lower.castShadow = true;
    root.add(lower);

    const cabinLen = variant === 'suv' ? 2.75 : 2.15;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.55, cabinLen), glassMat);
    cabin.position.set(0, 0.34 + h + 0.25, variant === 'suv' ? 0.3 : 0.15);
    cabin.castShadow = true;
    root.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, cabinLen - 0.12), bodyMat);
    roof.position.set(0, 0.34 + h + 0.53, variant === 'suv' ? 0.3 : 0.15);
    root.add(roof);
  }

  // Bumpers & Lights
  const rearZ = variant === 'truck' ? 2.88 : 2.18;
  const frontZ = variant === 'truck' ? -2.66 : -2.18;

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.18, 0.14), darkMat);
  rearBumper.position.set(0, 0.36, rearZ);
  root.add(rearBumper);

  for (const side of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.08), tailMat);
    tail.position.set(side * 0.7, 0.68, rearZ + 0.02);
    root.add(tail);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), headMat);
    head.position.set(side * 0.68, 0.64, frontZ - 0.02);
    root.add(head);
  }

  const wheels: THREE.Group[] = [];
  const wheelRadius = variant === 'truck' ? 0.42 : 0.35;
  const wz = variant === 'truck' ? 1.85 : 1.32;
  const wx = variant === 'truck' ? 1.02 : 0.92;
  for (const [x, z] of [
    [-wx, -wz],
    [wx, -wz],
    [-wx, wz],
    [wx, wz],
  ]) {
    const w = createWheelAssembly(wheelRadius, 0.26, 0x64748b);
    w.position.set(x, wheelRadius, z);
    root.add(w);
    wheels.push(w);
  }

  return { root, wheels };
}
