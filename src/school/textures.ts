import * as THREE from 'three';

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createSchoolSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // Rich charcoal-navy background
  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 384);

  // Ornate gold double border
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 988, 348);
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, 960, 320);

  // Golden school crest circle at top center
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(512, 82, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Inner lotus/dharma motif inside crest
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(512, 82, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(512, 82, 9, 0, Math.PI * 2);
  ctx.fill();

  // Main School Name
  ctx.fillStyle = '#fef08a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 62px "Prompt", "Noto Sans Thai", sans-serif';
  ctx.fillText('โรงเรียนวัดบ่อ (นันทวิทยา)', 512, 188);

  // Subtitle
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 46px "Prompt", "Noto Sans Thai", sans-serif';
  ctx.fillText('นครปากเกร็ด ๑', 512, 275);

  return finalizeTexture(canvas, maxAnisotropy);
}

export function createCourtTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  // Outer green/cyan border apron
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 0, 1024, 640);

  // Inner bright royal blue court
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(48, 44, 928, 552);

  // Center red circle
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(512, 320, 66, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right yellow key zones
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(178, 320, 105, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.fillRect(48, 250, 130, 140);

  ctx.beginPath();
  ctx.arc(846, 320, 105, Math.PI / 2, -Math.PI / 2);
  ctx.fill();
  ctx.fillRect(846, 250, 130, 140);

  // Crisp white court lines
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(48, 44, 928, 552);

  // Half-court line
  ctx.beginPath();
  ctx.moveTo(512, 44);
  ctx.lineTo(512, 596);
  ctx.stroke();

  // Center circle outline
  ctx.beginPath();
  ctx.arc(512, 320, 66, 0, Math.PI * 2);
  ctx.stroke();

  // Left & right key outlines
  ctx.strokeRect(48, 250, 130, 140);
  ctx.beginPath();
  ctx.arc(178, 320, 105, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  ctx.strokeRect(846, 250, 130, 140);
  ctx.beginPath();
  ctx.arc(846, 320, 105, Math.PI / 2, -Math.PI / 2);
  ctx.stroke();

  return finalizeTexture(canvas, maxAnisotropy);
}

export function createRoadTexture(maxAnisotropy: number, withCrosswalk = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle road edge lines
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 14, 1024, 6);
  ctx.fillRect(0, 236, 1024, 6);

  // Dashed yellow/white center line
  ctx.fillStyle = '#fbbf24';
  for (let x = 20; x < 1024; x += 96) {
    ctx.fillRect(x, 124, 52, 8);
  }

  if (withCrosswalk) {
    // Zebra crossing near entrance X=+10 (center-right)
    ctx.fillStyle = '#f8fafc';
    for (let y = 26; y < 230; y += 30) {
      ctx.fillRect(540, y, 56, 18);
    }
  }

  return finalizeTexture(canvas, maxAnisotropy);
}

export function createCourtyardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e7c6b3';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle warm brick/paver tile grid
  const step = 32;
  for (let y = 0; y < 512; y += step) {
    const offset = (y / step) % 2 === 0 ? 0 : step / 2;
    for (let x = -step; x < 512; x += step) {
      const shade = ((x * 7 + y * 13) % 16) - 8;
      ctx.fillStyle = `rgb(${232 + shade}, ${196 + shade}, ${178 + shade})`;
      ctx.fillRect(x + offset + 1, y + 1, step - 2, step - 2);
    }
  }

  return finalizeTexture(canvas, maxAnisotropy, 10, 7);
}

export function createThaiFlagTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  const h = 320;
  // Red (1/6), White (1/6), Blue (2/6), White (1/6), Red (1/6)
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 512, h / 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, h / 6, 512, h / 6);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, (h * 2) / 6, 512, (h * 2) / 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, (h * 4) / 6, 512, h / 6);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, (h * 5) / 6, 512, h / 6);

  return finalizeTexture(canvas, maxAnisotropy);
}

export function createSmallSignTexture(
  text: string,
  bgHex: string,
  textHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 46px "Prompt", "Noto Sans Thai", sans-serif';
  ctx.fillText(text, 256, 66);

  return finalizeTexture(canvas, maxAnisotropy);
}
