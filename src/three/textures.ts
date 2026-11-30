import * as THREE from 'three';

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createRoadTexture(anisotropy: number, isNight = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Base dark asphalt
  ctx.fillStyle = isNight ? '#1b2029' : '#262b34';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle asphalt grain
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const v = 30 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear strips along 4 lanes
  const laneCenters = [192, 392, 632, 832];
  for (const cx of laneCenters) {
    const grad = ctx.createLinearGradient(cx - 50, 0, cx + 50, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(10,12,16,0.22)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 50, 0, 100, 1024);
  }

  // Outer shoulder lines (solid white)
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(36, 0, 14, 1024);
  ctx.fillRect(974, 0, 14, 1024);

  // Inner lane dashed dividers
  ctx.fillStyle = '#cbd5e1';
  const dashCount = 4;
  const dashStep = 1024 / dashCount;
  for (let i = 0; i < dashCount; i++) {
    const y = i * dashStep + 34;
    ctx.fillRect(288, y, 10, 140);
    ctx.fillRect(726, y, 10, 140);
  }

  // Double yellow center line
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(496, 0, 11, 1024);
  ctx.fillRect(517, 0, 11, 1024);

  return finalizeColorTexture(canvas, anisotropy, 1, 1);
}

export function createBarrierTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = '#dc2626';
  for (let x = 0; x < 512; x += 128) {
    ctx.fillRect(x, 0, 64, 128);
  }

  // Subtle grime/edge shadow at bottom
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,255,255,0.12)');
  grad.addColorStop(0.75, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  return finalizeColorTexture(canvas, anisotropy, 1, 1);
}

export function createGantryBannerTexture(label: string, anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1024, 256);

  // Border stripe
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 1024, 12);
  ctx.fillRect(0, 244, 1024, 12);

  // Checkered flags left and right
  const drawCheckers = (startX: number) => {
    const size = 32;
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#f8fafc' : '#090d16';
        ctx.fillRect(startX + col * size, 16 + row * size, size, size);
      }
    }
  };
  drawCheckers(20);
  drawCheckers(1024 - 20 - 5 * 32);

  // Title text
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 700 104px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 512, 134);

  const tex = finalizeColorTexture(canvas, anisotropy);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createChevronSignTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 14;
  ctx.strokeRect(8, 8, 240, 240);

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(64, 48);
  ctx.lineTo(136, 48);
  ctx.lineTo(198, 128);
  ctx.lineTo(136, 208);
  ctx.lineTo(64, 208);
  ctx.lineTo(126, 128);
  ctx.closePath();
  ctx.fill();

  const tex = finalizeColorTexture(canvas, anisotropy);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createBuildingTexture(
  isNight: boolean,
  hueOffset: number,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isNight ? '#0f1624' : '#334155';
  ctx.fillRect(0, 0, 256, 512);

  const cols = 6;
  const rows = 16;
  const padX = 10;
  const padY = 10;
  const winW = (256 - padX * (cols + 1)) / cols;
  const winH = (512 - padY * (rows + 1)) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = Math.random() > (isNight ? 0.35 : 0.2);
      if (isNight) {
        if (lit) {
          ctx.fillStyle = Math.random() > 0.3 ? '#fde68a' : '#38bdf8';
        } else {
          ctx.fillStyle = '#172033';
        }
      } else {
        ctx.fillStyle = lit
          ? `hsl(${205 + hueOffset}, 35%, ${55 + Math.random() * 18}%)`
          : '#1e293b';
      }
      ctx.fillRect(padX + c * (winW + padX), padY + r * (winH + padY), winW, winH);
    }
  }

  return finalizeColorTexture(canvas, anisotropy, 1, 1);
}

export function createLicensePlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 34, 64);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 30px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RACING 3D', 145, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSkyDomeTexture(theme: 'sunset' | 'alpine' | 'night'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (theme === 'sunset') {
    grad.addColorStop(0, '#1e3a8a');
    grad.addColorStop(0.38, '#6366f1');
    grad.addColorStop(0.65, '#f97316');
    grad.addColorStop(0.84, '#fde047');
    grad.addColorStop(1, '#fed7aa');
  } else if (theme === 'alpine') {
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.45, '#38bdf8');
    grad.addColorStop(0.82, '#bae6fd');
    grad.addColorStop(1, '#e0f2fe');
  } else {
    grad.addColorStop(0, '#030712');
    grad.addColorStop(0.5, '#0f172a');
    grad.addColorStop(0.85, '#1e1b4b');
    grad.addColorStop(1, '#312e81');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  if (theme === 'night') {
    // Crisp stars
    for (let i = 0; i < 320; i++) {
      const sx = Math.random() * 1024;
      const sy = Math.random() * 340;
      const r = Math.random() * 1.6 + 0.4;
      ctx.fillStyle = `rgba(255,255,255,${0.4 + Math.random() * 0.6})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Soft painted clouds
    for (let i = 0; i < 42; i++) {
      const cx = Math.random() * 1024;
      const cy = 120 + Math.random() * 180;
      const w = 90 + Math.random() * 140;
      const h = 18 + Math.random() * 24;
      const cGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.6);
      cGrad.addColorStop(
        0,
        theme === 'sunset' ? 'rgba(255, 237, 213, 0.55)' : 'rgba(255, 255, 255, 0.65)'
      );
      cGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createWaterfallTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, 'rgba(186, 230, 253, 0.15)');
  grad.addColorStop(0.2, 'rgba(125, 211, 252, 0.78)');
  grad.addColorStop(0.5, 'rgba(240, 249, 255, 0.92)');
  grad.addColorStop(0.8, 'rgba(125, 211, 252, 0.78)');
  grad.addColorStop(1, 'rgba(186, 230, 253, 0.15)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 160; i++) {
    const x = 20 + Math.random() * 216;
    const y = Math.random() * 512;
    const len = 24 + Math.random() * 68;
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(x, y, 3 + Math.random() * 4, len);
  }

  return finalizeColorTexture(canvas, anisotropy, 1, 2);
}
