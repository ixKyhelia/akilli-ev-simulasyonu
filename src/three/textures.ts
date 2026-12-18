import * as THREE from 'three';

export interface TextureBundle {
  parquet: THREE.CanvasTexture;
  marbleTile: THREE.CanvasTexture;
  bathTile: THREE.CanvasTexture;
  stucco: THREE.CanvasTexture;
  woodCladding: THREE.CanvasTexture;
  stoneCladding: THREE.CanvasTexture;
  interiorWall: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  paverStone: THREE.CanvasTexture;
  poolMosaic: THREE.CanvasTexture;
  roofTexture: THREE.CanvasTexture;
  woodDoor: THREE.CanvasTexture;
  officeMonitorCode: THREE.CanvasTexture;
  officeMonitorDash: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  solarPanel: THREE.CanvasTexture;
}

let cachedBundle: TextureBundle | null = null;

function createCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function makeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function seededNoise(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildParquet(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const rand = seededNoise(101);
  ctx.fillStyle = '#9b6b43';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 64;
    const cols = 3;
    const colW = 128;
    for (let c = -1; c < cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;
      const shade = Math.floor((rand() - 0.5) * 26);
      ctx.fillStyle = `rgb(${155 + shade}, ${106 + Math.floor(shade * 0.7)}, ${66 + Math.floor(shade * 0.5)})`;
      ctx.fillRect(x, y, colW, rowH);

      // Subtle wood grain lines
      ctx.strokeStyle = 'rgba(68, 40, 18, 0.22)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 6; g++) {
        const gy = y + 3 + (g / 6) * (rowH - 6);
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.bezierCurveTo(
          x + colW * 0.35,
          gy + (rand() - 0.5) * 3,
          x + colW * 0.7,
          gy + (rand() - 0.5) * 3,
          x + colW,
          gy
        );
        ctx.stroke();
      }

      // Plank seams
      ctx.strokeStyle = 'rgba(52, 30, 14, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 0.5, y + 0.5, colW - 1, rowH - 1);
    }
  }
  return makeTexture(canvas, 3, 3);
}

function buildMarbleTile(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const rand = seededNoise(202);
  ctx.fillStyle = '#ebe8e1';
  ctx.fillRect(0, 0, 256, 256);

  const tiles = 2;
  const tileSize = 256 / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const x0 = tx * tileSize;
      const y0 = ty * tileSize;
      const tint = Math.floor((rand() - 0.5) * 10);
      ctx.fillStyle = `rgb(${237 + tint}, ${234 + tint}, ${228 + tint})`;
      ctx.fillRect(x0, y0, tileSize, tileSize);

      // Veins
      for (let v = 0; v < 4; v++) {
        ctx.strokeStyle = `rgba(145, 142, 136, ${0.14 + rand() * 0.16})`;
        ctx.lineWidth = 0.8 + rand() * 1.4;
        ctx.beginPath();
        let vx = x0 + rand() * tileSize;
        let vy = y0 + rand() * tileSize;
        ctx.moveTo(vx, vy);
        for (let s = 0; s < 4; s++) {
          vx += (rand() - 0.35) * 45;
          vy += (rand() - 0.35) * 45;
          ctx.lineTo(vx, vy);
        }
        ctx.stroke();
      }
      // Grout
      ctx.strokeStyle = 'rgba(170, 166, 158, 0.75)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x0 + 1, y0 + 1, tileSize - 2, tileSize - 2);
    }
  }
  return makeTexture(canvas, 3, 3);
}

function buildBathTile(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const rand = seededNoise(303);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 256, 256);

  const grid = 4;
  const size = 256 / grid;
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const delta = Math.floor((rand() - 0.5) * 14);
      ctx.fillStyle = `rgb(${205 + delta}, ${214 + delta}, ${224 + delta})`;
      ctx.fillRect(c * size + 2, r * size + 2, size - 4, size - 4);
      // Micro speckles
      for (let p = 0; p < 12; p++) {
        ctx.fillStyle = 'rgba(100, 116, 139, 0.14)';
        ctx.fillRect(c * size + 4 + rand() * (size - 8), r * size + 4 + rand() * (size - 8), 2, 2);
      }
    }
  }
  return makeTexture(canvas, 3, 3);
}

function buildStucco(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const rand = seededNoise(404);
  ctx.fillStyle = '#ece9e2';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4200; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.22)' : 'rgba(140,134,125,0.14)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  // Subtle architectural panel lines
  ctx.strokeStyle = 'rgba(155, 150, 142, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  return makeTexture(canvas, 2, 2);
}

function buildWoodCladding(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const rand = seededNoise(505);
  ctx.fillStyle = '#6f482b';
  ctx.fillRect(0, 0, 256, 256);

  const slats = 8;
  const slatW = 256 / slats;
  for (let i = 0; i < slats; i++) {
    const x = i * slatW;
    const shade = Math.floor((rand() - 0.5) * 24);
    ctx.fillStyle = `rgb(${128 + shade}, ${82 + Math.floor(shade * 0.7)}, ${49 + Math.floor(shade * 0.5)})`;
    ctx.fillRect(x + 1, 0, slatW - 3, 256);

    // Vertical wood grain
    ctx.strokeStyle = 'rgba(54, 32, 16, 0.28)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 4; g++) {
      const gx = x + 4 + rand() * (slatW - 8);
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx + (rand() - 0.5) * 3, 256);
      ctx.stroke();
    }

    // Shadow gap between slats
    ctx.fillStyle = '#2d1c10';
    ctx.fillRect(x + slatW - 2, 0, 2, 256);
  }
  return makeTexture(canvas, 2, 1);
}

function buildStoneCladding(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const rand = seededNoise(606);
  ctx.fillStyle = '#525760';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 6;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    let x = -((r % 2) * 30);
    while (x < 256) {
      const w = 44 + Math.floor(rand() * 44);
      const base = 92 + Math.floor((rand() - 0.5) * 34);
      ctx.fillStyle = `rgb(${base}, ${base + 2}, ${base + 6})`;
      ctx.fillRect(x + 1.5, r * rowH + 1.5, w - 3, rowH - 3);
      // Stone highlight edge
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 2, r * rowH + 2, w - 4, 3);
      x += w;
    }
  }
  return makeTexture(canvas, 3, 1);
}

function buildInteriorWall(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const rand = seededNoise(707);
  ctx.fillStyle = '#f3f1ec';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(180,175,168,0.11)';
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  return makeTexture(canvas, 2, 2);
}

function buildGrass(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const rand = seededNoise(808);
  ctx.fillStyle = '#386e2d';
  ctx.fillRect(0, 0, 256, 256);

  // Organic patches
  for (let i = 0; i < 40; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 10 + rand() * 22;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(72, 130, 52, 0.28)' : 'rgba(42, 86, 33, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grass blades
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.strokeStyle =
      rand() > 0.45 ? 'rgba(98, 165, 68, 0.45)' : 'rgba(34, 72, 26, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 3, y - 3 - rand() * 4);
    ctx.stroke();
  }
  return makeTexture(canvas, 12, 12);
}

function buildAsphalt(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const rand = seededNoise(909);
  ctx.fillStyle = '#2b2f36';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 5500; i++) {
    const v = 30 + Math.floor(rand() * 42);
    ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 5})`;
    ctx.fillRect(rand() * 256, rand() * 256, 1.5, 1.5);
  }
  return makeTexture(canvas, 16, 2);
}

function buildPaverStone(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const rand = seededNoise(1010);
  ctx.fillStyle = '#4b525c';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 4;
  const h = 256 / rows;
  const w = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const shift = (r % 2) * (w * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = Math.floor((rand() - 0.5) * 20);
      const val = 104 + shade;
      ctx.fillStyle = `rgb(${val}, ${val + 3}, ${val + 8})`;
      ctx.fillRect(c * w + shift + 1.5, r * h + 1.5, w - 3, h - 3);
    }
  }
  return makeTexture(canvas, 4, 4);
}

function buildPoolMosaic(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const rand = seededNoise(1111);
  ctx.fillStyle = '#f0f9ff';
  ctx.fillRect(0, 0, 256, 256);

  const grid = 12;
  const size = 256 / grid;
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const pick = rand();
      let color = '#22c1e6';
      if (pick < 0.25) color = '#00b4d8';
      else if (pick < 0.52) color = '#48cae4';
      else if (pick < 0.78) color = '#90e0ef';
      ctx.fillStyle = color;
      ctx.fillRect(c * size + 1.5, r * size + 1.5, size - 3, size - 3);
    }
  }
  return makeTexture(canvas, 4, 3);
}

function buildRoofTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const rand = seededNoise(1212);
  ctx.fillStyle = '#333942';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    const shade = 48 + Math.floor((rand() - 0.5) * 10);
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = '#23272e';
    ctx.fillRect(0, y + 30, 256, 2);
  }
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(rand() * 256, rand() * 256, 1.5, 1.5);
  }
  return makeTexture(canvas, 3, 3);
}

function buildWoodDoor(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const rand = seededNoise(1313);
  ctx.fillStyle = '#5c3820';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 65; i++) {
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(42, 22, 10, 0.35)' : 'rgba(116, 74, 44, 0.25)';
    ctx.lineWidth = 1 + rand() * 2;
    const x = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (rand() - 0.5) * 12, 85, x + (rand() - 0.5) * 12, 170, x, 256);
    ctx.stroke();
  }
  // Subtle recessed door panel frame
  ctx.strokeStyle = 'rgba(35, 18, 8, 0.5)';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 20, 208, 216);

  return makeTexture(canvas, 1, 1);
}

function buildOfficeMonitorCode(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const rand = seededNoise(1414);
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(0, 0, 256, 256);

  // Left IDE sidebar
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 44, 256);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(44, 0, 2, 256);
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i === 3 ? '#38bdf8' : '#475569';
    ctx.fillRect(8, 16 + i * 16, 26, 5);
  }

  // Top tab bar
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(46, 0, 210, 18);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(52, 4, 48, 10);

  // Syntax-highlighted code lines
  const palette = ['#38bdf8', '#34d399', '#fbbf24', '#a78bfa', '#94a3b8'];
  for (let row = 0; row < 20; row++) {
    const y = 28 + row * 11;
    const indent = (row % 4) * 10;
    let x = 56 + indent;
    const segments = 2 + Math.floor(rand() * 3);
    for (let s = 0; s < segments; s++) {
      const w = 16 + Math.floor(rand() * 44);
      if (x + w > 246) break;
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.fillRect(x, y, w, 4);
      x += w + 6;
    }
  }
  return makeTexture(canvas, 1, 1);
}

function buildOfficeMonitorDash(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 256);

  // Header
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 22);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(10, 7, 72, 8);

  // Mini KPI cards
  const kpiColors = ['#38bdf8', '#34d399', '#818cf8'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(10 + i * 80, 32, 74, 42);
    ctx.fillStyle = kpiColors[i];
    ctx.fillRect(16 + i * 80, 42, 36, 8);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(16 + i * 80, 56, 52, 5);
  }

  // Bar chart panel
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(10, 86, 114, 152);
  const bars = [48, 86, 64, 108, 72, 96];
  bars.forEach((bh, idx) => {
    ctx.fillStyle = idx % 2 === 0 ? '#0ea5e9' : '#22d3ee';
    ctx.fillRect(20 + idx * 16, 226 - bh, 10, bh);
  });

  // Line chart panel
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(132, 86, 114, 152);
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(142, 200);
  ctx.lineTo(164, 168);
  ctx.lineTo(186, 182);
  ctx.lineTo(208, 134);
  ctx.lineTo(234, 116);
  ctx.stroke();

  return makeTexture(canvas, 1, 1);
}

function buildSoftGlow(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128);
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 224, 150, 0.95)');
  grad.addColorStop(0.35, 'rgba(255, 210, 125, 0.45)');
  grad.addColorStop(0.7, 'rgba(255, 195, 100, 0.12)');
  grad.addColorStop(1, 'rgba(255, 195, 100, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildSolarPanel(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512);
  // Deep monocrystalline navy/indigo silicon base
  const bg = ctx.createLinearGradient(0, 0, 512, 512);
  bg.addColorStop(0, '#0b1b3d');
  bg.addColorStop(0.5, '#102a63');
  bg.addColorStop(1, '#0c1e4a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // 6x10 photovoltaic cells with silver busbars & subtle sheen
  const cols = 10;
  const rows = 6;
  const pad = 12;
  const cellW = (512 - pad * 2) / cols;
  const cellH = (512 - pad * 2) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * cellW;
      const y = pad + r * cellH;
      ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(30, 64, 175, 0.28)' : 'rgba(15, 23, 42, 0.25)';
      ctx.fillRect(x + 2, y + 2, cellW - 4, cellH - 4);

      // Fine vertical silver collector fingers
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
      ctx.lineWidth = 1;
      for (const frac of [0.3, 0.7]) {
        ctx.beginPath();
        ctx.moveTo(x + cellW * frac, y + 2);
        ctx.lineTo(x + cellW * frac, y + cellH - 2);
        ctx.stroke();
      }
    }
  }

  // Cell grid dividers
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.lineWidth = 2;
  for (let c = 0; c <= cols; c++) {
    const x = pad + c * cellW;
    ctx.beginPath();
    ctx.moveTo(x, pad);
    ctx.lineTo(x, 512 - pad);
    ctx.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    const y = pad + r * cellH;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(512 - pad, y);
    ctx.stroke();
  }

  // Subtle diagonal sky reflection sheen
  const sheen = ctx.createLinearGradient(0, 0, 512, 240);
  sheen.addColorStop(0, 'rgba(186, 230, 253, 0.16)');
  sheen.addColorStop(0.5, 'rgba(186, 230, 253, 0.04)');
  sheen.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 512, 512);

  // Outer brushed aluminum border
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 502);

  return makeTexture(canvas, 1, 1);
}

export function getTextures(): TextureBundle {
  if (cachedBundle) return cachedBundle;
  cachedBundle = {
    parquet: buildParquet(),
    marbleTile: buildMarbleTile(),
    bathTile: buildBathTile(),
    stucco: buildStucco(),
    woodCladding: buildWoodCladding(),
    stoneCladding: buildStoneCladding(),
    interiorWall: buildInteriorWall(),
    grass: buildGrass(),
    asphalt: buildAsphalt(),
    paverStone: buildPaverStone(),
    poolMosaic: buildPoolMosaic(),
    roofTexture: buildRoofTexture(),
    woodDoor: buildWoodDoor(),
    officeMonitorCode: buildOfficeMonitorCode(),
    officeMonitorDash: buildOfficeMonitorDash(),
    softGlow: buildSoftGlow(),
    solarPanel: buildSolarPanel(),
  };
  return cachedBundle;
}
