import * as THREE from 'three';

export interface ProceduralTexturePack {
  oakColor: THREE.CanvasTexture;
  oakBump: THREE.CanvasTexture;
  tileColor: THREE.CanvasTexture;
  tileBump: THREE.CanvasTexture;
  stoneColor: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  rugColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(maxAniso, 8);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTexturePack(maxAnisotropy: number): ProceduralTexturePack {
  // 1. Warm European Oak Planks (color + bump)
  const [oakC, octx] = makeCanvas(512, 512);
  const [oakB, obctx] = makeCanvas(512, 512);
  octx.fillStyle = '#D5BFA2';
  octx.fillRect(0, 0, 512, 512);
  obctx.fillStyle = '#D8D8D8';
  obctx.fillRect(0, 0, 512, 512);

  const plankRows = 8;
  const rowH = 512 / plankRows;
  for (let r = 0; r < plankRows; r++) {
    const y = r * rowH;
    const offset = (r % 2) * 128 + ((r * 37) % 64);
    for (let x = -256; x < 640; x += 256) {
      const px = x + offset;
      const shade = ((r * 13 + x) % 19) - 9;
      const baseR = 190 + shade;
      const baseG = 160 + Math.round(shade * 0.9);
      const baseB = 124 + Math.round(shade * 0.7);
      octx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      octx.fillRect(px, y, 254, rowH - 2);

      // Subtle wood grain fibers
      for (let g = 0; g < 16; g++) {
        const gy = y + 3 + (g / 16) * (rowH - 6);
        octx.fillStyle = g % 3 === 0 ? 'rgba(98,66,38,0.12)' : 'rgba(245,226,198,0.08)';
        octx.fillRect(px, gy, 254, 1.5);
        obctx.fillStyle = g % 2 === 0 ? 'rgba(155,155,155,0.22)' : 'rgba(235,235,235,0.15)';
        obctx.fillRect(px, gy, 254, 1.5);
      }

      // Plank joints
      octx.fillStyle = 'rgba(84,56,34,0.42)';
      octx.fillRect(px + 254, y, 2, rowH);
      obctx.fillStyle = '#4A4A4A';
      obctx.fillRect(px + 254, y, 2, rowH);
    }
    octx.fillStyle = 'rgba(84,56,34,0.38)';
    octx.fillRect(0, y + rowH - 2, 512, 2);
    obctx.fillStyle = '#404040';
    obctx.fillRect(0, y + rowH - 2, 512, 2);
  }

  // 2. Architectural Porcelain Tile (color + bump)
  const [tileC, tctx] = makeCanvas(512, 512);
  const [tileB, tbctx] = makeCanvas(512, 512);
  tctx.fillStyle = '#8F9BA8';
  tctx.fillRect(0, 0, 512, 512);
  tbctx.fillStyle = '#383838';
  tbctx.fillRect(0, 0, 512, 512);

  const cells = 4;
  const cell = 512 / cells;
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const jitter = ((r * 7 + c * 11) % 7) - 3;
      const v = 196 + jitter;
      tctx.fillStyle = `rgb(${v},${v + 5},${v + 10})`;
      tctx.fillRect(c * cell + 4, r * cell + 4, cell - 8, cell - 8);
      tbctx.fillStyle = '#EAEAEA';
      tbctx.fillRect(c * cell + 4, r * cell + 4, cell - 8, cell - 8);
      // Soft speckle variation
      for (let s = 0; s < 14; s++) {
        const sx = c * cell + 8 + ((r * 23 + c * 31 + s * 43) % (cell - 16));
        const sy = r * cell + 8 + ((r * 17 + c * 19 + s * 29) % (cell - 16));
        tctx.fillStyle = 'rgba(100,116,134,0.12)';
        tctx.fillRect(sx, sy, 6, 4);
      }
    }
  }

  // 3. Stone / Terrace Slab
  const [stoneC, sctx] = makeCanvas(256, 256);
  sctx.fillStyle = '#C4C6C2';
  sctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 480; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const sz = 1 + (i % 4);
    sctx.fillStyle = i % 2 === 0 ? 'rgba(90,94,92,0.09)' : 'rgba(255,255,252,0.12)';
    sctx.fillRect(x, y, sz, sz);
  }
  sctx.strokeStyle = 'rgba(110,114,110,0.22)';
  sctx.lineWidth = 2;
  sctx.strokeRect(1, 1, 126, 126);
  sctx.strokeRect(129, 1, 126, 126);
  sctx.strokeRect(1, 129, 126, 126);
  sctx.strokeRect(129, 129, 126, 126);

  // 4. Matte Architectural Plaster Bump
  const [plasterB, pctx] = makeCanvas(256, 256);
  pctx.fillStyle = '#C8C8C8';
  pctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const lum = 185 + ((i * 17) % 45);
    pctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    pctx.fillRect(x, y, 2, 2);
  }

  // 5. Woven Area Rug
  const [rugC, rctx] = makeCanvas(256, 256);
  rctx.fillStyle = '#DDD6C9';
  rctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    rctx.fillStyle = y % 8 === 0 ? 'rgba(130,118,100,0.12)' : 'rgba(255,252,246,0.1)';
    rctx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 6) {
    rctx.fillStyle = 'rgba(110,100,88,0.08)';
    rctx.fillRect(x, 0, 2, 256);
  }
  // Quiet geometric architectural border
  rctx.strokeStyle = 'rgba(92,84,72,0.22)';
  rctx.lineWidth = 6;
  rctx.strokeRect(16, 16, 224, 224);

  // 6. Soft Radial Contact Shadow
  const [shC, shctx] = makeCanvas(128, 128);
  const grad = shctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  shctx.fillStyle = grad;
  shctx.fillRect(0, 0, 128, 128);

  const oakColor = configureTexture(new THREE.CanvasTexture(oakC), true, maxAnisotropy, 3, 3);
  const oakBump = configureTexture(new THREE.CanvasTexture(oakB), false, maxAnisotropy, 3, 3);
  const tileColor = configureTexture(new THREE.CanvasTexture(tileC), true, maxAnisotropy, 3, 3);
  const tileBump = configureTexture(new THREE.CanvasTexture(tileB), false, maxAnisotropy, 3, 3);
  const stoneColor = configureTexture(new THREE.CanvasTexture(stoneC), true, maxAnisotropy, 2, 2);
  const plasterBump = configureTexture(new THREE.CanvasTexture(plasterB), false, maxAnisotropy, 3, 2);
  const rugColor = configureTexture(new THREE.CanvasTexture(rugC), true, maxAnisotropy, 1, 1);
  const contactShadow = new THREE.CanvasTexture(shC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  return {
    oakColor,
    oakBump,
    tileColor,
    tileBump,
    stoneColor,
    plasterBump,
    rugColor,
    contactShadow,
    dispose: () => {
      oakColor.dispose();
      oakBump.dispose();
      tileColor.dispose();
      tileBump.dispose();
      stoneColor.dispose();
      plasterBump.dispose();
      rugColor.dispose();
      contactShadow.dispose();
    },
  };
}
