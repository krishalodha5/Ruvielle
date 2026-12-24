import * as THREE from 'three';
import { getCategoryMeta, type DetectedObject } from '../lib/layoutSchema';
import type { ProceduralTexturePack } from './textures';

export type VisualTheme = 'daylight' | 'minimal' | 'blueprint';

export interface FurnitureBuildOptions {
  obj: DetectedObject;
  widthM: number;
  depthM: number;
  heightM: number;
  theme: VisualTheme;
  isSoftwareGl: boolean;
  textures: ProceduralTexturePack;
  selected: boolean;
  wallHeightScale: number;
  wallHeightM?: number;
}

function makeStd(
  color: string | number,
  roughness: number,
  metalness = 0,
  extra?: THREE.MeshStandardMaterialParameters
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  });
}

function resolveColor(hex: string, theme: VisualTheme, role: 'primary' | 'secondary' | 'accent'): number {
  if (theme === 'minimal') {
    if (role === 'primary') return 0xe9ecef;
    if (role === 'secondary') return 0xd3d8de;
    return 0xb4bcc5;
  }
  if (theme === 'blueprint') {
    if (role === 'primary') return 0x3b6ea5;
    if (role === 'secondary') return 0x224368;
    return 0x6ba8dc;
  }
  const safeHex = typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#6B7280';
  return new THREE.Color(safeHex).getHex();
}

function addBox(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  group.add(mesh);
  return mesh;
}

function addCyl(
  group: THREE.Group,
  rt: number,
  rb: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  castShadow = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function addFourLegs(
  group: THREE.Group,
  w: number,
  d: number,
  legH: number,
  legRadius: number,
  insetX: number,
  insetZ: number,
  mat: THREE.Material
) {
  const xs = [-w * 0.5 + insetX, w * 0.5 - insetX];
  const zs = [-d * 0.5 + insetZ, d * 0.5 - insetZ];
  for (const x of xs) {
    for (const z of zs) {
      addCyl(group, legRadius, legRadius * 0.72, legH, 8, x, legH * 0.5, z, mat);
    }
  }
}

/**
 * Builds a composite 3–12 part architectural 3D object anchored cleanly at bottom-center (y = 0).
 */
export function buildFurnitureGroup(opts: FurnitureBuildOptions): THREE.Group {
  const { obj, widthM, depthM, heightM, theme, textures, selected, wallHeightScale, wallHeightM } = opts;
  const group = new THREE.Group();
  group.name = obj.id;
  group.userData = { objectId: obj.id, category: obj.category };

  const w = Number.isFinite(widthM) ? Math.max(0.18, widthM) : 1.0;
  const d = Number.isFinite(depthM) ? Math.max(0.18, depthM) : 1.0;
  const h = Number.isFinite(heightM) ? Math.max(0.025, heightM) : 1.0;
  const meta = getCategoryMeta(obj.category);
  const baseHex = obj.color ?? meta.defaultColor;

  const primaryMat = makeStd(resolveColor(baseHex, theme, 'primary'), 0.82, 0.02);
  const woodMat = makeStd(
    theme === 'minimal' ? 0xd8dce0 : theme === 'blueprint' ? 0x2c527a : 0x7c5b3e,
    0.58,
    0.04
  );
  const metalMat = makeStd(
    theme === 'blueprint' ? 0x8cc2f0 : theme === 'minimal' ? 0xadb5bd : 0xc2c8d0,
    0.26,
    0.85
  );
  const darkMetalMat = makeStd(
    theme === 'blueprint' ? 0x1e3a5f : theme === 'minimal' ? 0x6b7280 : 0x56606b,
    0.42,
    0.48
  );
  const ceramicMat = makeStd(
    theme === 'blueprint' ? 0x5c89b8 : 0xeef1f5,
    0.18,
    0.04
  );
  const cushionLightMat = makeStd(
    theme === 'minimal' ? 0xf3f5f7 : theme === 'blueprint' ? 0x5280b0 : 0xe4ddd2,
    0.9,
    0
  );
  const accentPillowMat = makeStd(
    theme === 'minimal' ? 0xcad0d6 : theme === 'blueprint' ? 0x7cb8ed : 0xc27b4b,
    0.92,
    0
  );
  // Avoid per-object WebGL transmission passes (which can stall or lose context on large buildings with many windows).
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: theme === 'blueprint' ? 0x67b3f5 : 0x8dbdd9,
    roughness: 0.08,
    metalness: 0.14,
    clearcoat: 1.0,
    transparent: true,
    opacity: theme === 'blueprint' ? 0.45 : 0.38,
    depthWrite: false,
  });

  try {
    switch (obj.category) {
    case 'sofa': {
      const legH = 0.14;
      const baseH = 0.16;
      const seatH = 0.18;
      const backH = Math.max(0.32, h - legH - baseH * 0.5);
      addFourLegs(group, w, d, legH, 0.028, 0.12, 0.12, woodMat);
      addBox(group, w, baseH, d * 0.96, 0, legH + baseH * 0.5, 0, woodMat);
      // 3 distinct seat cushions
      const armW = Math.min(0.18, w * 0.12);
      const innerW = w - armW * 2;
      const cCount = w > 1.7 ? 3 : 2;
      const cw = (innerW - 0.04) / cCount;
      for (let i = 0; i < cCount; i++) {
        const cx = -innerW * 0.5 + cw * (i + 0.5) + 0.02 * (i === 0 ? -0.2 : i === cCount - 1 ? 0.2 : 0);
        addBox(group, cw - 0.02, seatH, d * 0.72, cx, legH + baseH + seatH * 0.45, d * 0.1, primaryMat);
        // Back cushion
        const b = addBox(group, cw - 0.03, backH * 0.68, 0.16, cx, legH + baseH + seatH + backH * 0.24, -d * 0.27, primaryMat);
        b.rotation.x = -0.14;
      }
      // Structural backrest & armrests
      addBox(group, w, backH, 0.16, 0, legH + baseH + backH * 0.42, -d * 0.41, primaryMat);
      addBox(group, armW, h * 0.52, d * 0.92, -w * 0.5 + armW * 0.5, legH + h * 0.28, 0.02, primaryMat);
      addBox(group, armW, h * 0.52, d * 0.92, w * 0.5 - armW * 0.5, legH + h * 0.28, 0.02, primaryMat);
      // Accent throw pillows
      const pL = addBox(group, 0.24, 0.26, 0.1, -innerW * 0.42, legH + baseH + seatH + 0.14, -d * 0.12, accentPillowMat);
      pL.rotation.set(-0.2, 0.35, -0.12);
      const pR = addBox(group, 0.24, 0.26, 0.1, innerW * 0.42, legH + baseH + seatH + 0.14, -d * 0.12, accentPillowMat);
      pR.rotation.set(-0.2, -0.35, 0.12);
      break;
    }

    case 'armchair': {
      const legH = 0.18;
      addFourLegs(group, w, d, legH, 0.024, 0.1, 0.1, woodMat);
      addBox(group, w * 0.92, 0.14, d * 0.9, 0, legH + 0.07, 0, woodMat);
      addBox(group, w * 0.72, 0.16, d * 0.68, 0, legH + 0.21, d * 0.06, primaryMat);
      const back = addBox(group, w * 0.82, h * 0.55, 0.14, 0, legH + h * 0.42, -d * 0.32, primaryMat);
      back.rotation.x = -0.16;
      addBox(group, 0.1, h * 0.36, d * 0.76, -w * 0.4, legH + h * 0.24, 0, primaryMat);
      addBox(group, 0.1, h * 0.36, d * 0.76, w * 0.4, legH + h * 0.24, 0, primaryMat);
      break;
    }

    case 'bed': {
      const frameH = 0.24;
      const mattH = 0.22;
      addFourLegs(group, w, d, 0.09, 0.035, 0.12, 0.14, woodMat);
      addBox(group, w, frameH, d, 0, 0.09 + frameH * 0.5, 0, woodMat);
      // Slatted headboard
      addBox(group, w, h, 0.1, 0, h * 0.5, -d * 0.5 + 0.05, woodMat);
      addBox(group, w * 0.92, h * 0.42, 0.06, 0, h * 0.68, -d * 0.5 + 0.11, primaryMat);
      // Mattress
      addBox(group, w * 0.92, mattH, d * 0.92, 0, 0.09 + frameH + mattH * 0.45, 0.04, cushionLightMat);
      // Folded duvet / throw
      addBox(group, w * 0.95, mattH * 0.55, d * 0.6, 0, 0.09 + frameH + mattH * 0.78, d * 0.17, primaryMat);
      addBox(group, w * 0.96, 0.06, d * 0.18, 0, 0.09 + frameH + mattH * 1.02, -d * 0.06, cushionLightMat);
      // Two sleeping pillows
      const pw = w * 0.36;
      const p1 = addBox(group, pw, 0.12, 0.36, -w * 0.22, 0.09 + frameH + mattH + 0.04, -d * 0.28, cushionLightMat);
      p1.rotation.x = 0.22;
      const p2 = addBox(group, pw, 0.12, 0.36, w * 0.22, 0.09 + frameH + mattH + 0.04, -d * 0.28, cushionLightMat);
      p2.rotation.x = 0.22;
      break;
    }

    case 'nightstand': {
      addFourLegs(group, w, d, 0.14, 0.02, 0.06, 0.06, woodMat);
      addBox(group, w, h - 0.14, d, 0, 0.14 + (h - 0.14) * 0.5, 0, primaryMat);
      addBox(group, w * 0.86, 0.12, 0.025, 0, h * 0.68, d * 0.5 + 0.008, woodMat);
      addBox(group, 0.1, 0.018, 0.025, 0, h * 0.68, d * 0.5 + 0.028, metalMat);
      // Small bedside lamp accent
      addCyl(group, 0.05, 0.065, 0.14, 12, 0, h + 0.07, 0, ceramicMat);
      addCyl(group, 0.09, 0.12, 0.16, 12, 0, h + 0.22, 0, cushionLightMat);
      break;
    }

    case 'dining_table':
    case 'desk':
    case 'coffee_table': {
      const topThick = obj.category === 'coffee_table' ? 0.045 : 0.05;
      const legH = Math.max(0.18, h - topThick);
      const legR = obj.category === 'coffee_table' ? 0.025 : 0.032;
      const legMat = obj.category === 'desk' ? darkMetalMat : woodMat;
      addFourLegs(group, w, d, legH, legR, 0.1, 0.1, legMat);
      // Apron rails
      addBox(group, w * 0.82, 0.06, d * 0.72, 0, legH - 0.03, 0, legMat);
      // Beveled-look layered tabletop
      addBox(group, w, topThick, d, 0, legH + topThick * 0.5, 0, primaryMat);
      if (obj.category === 'desk') {
        // Sleek studio monitor prop
        addBox(group, 0.22, 0.018, 0.16, 0, h + 0.01, -d * 0.18, darkMetalMat);
        addBox(group, 0.04, 0.18, 0.03, 0, h + 0.1, -d * 0.22, darkMetalMat);
        addBox(group, Math.min(0.62, w * 0.42), 0.34, 0.025, 0, h + 0.26, -d * 0.19, darkMetalMat);
      } else if (obj.category === 'dining_table') {
        // Ceramic centerpiece bowl
        addCyl(group, 0.16, 0.09, 0.08, 16, 0, h + 0.04, 0, ceramicMat);
      } else {
        // Stacked art books
        addBox(group, 0.28, 0.032, 0.22, -w * 0.14, h + 0.016, 0.02, cushionLightMat);
        addBox(group, 0.22, 0.026, 0.18, -w * 0.14, h + 0.045, 0.02, accentPillowMat);
      }
      break;
    }

    case 'chair': {
      const seatY = Math.min(0.46, h * 0.54);
      addFourLegs(group, w * 0.9, d * 0.9, seatY - 0.02, 0.02, 0.06, 0.06, woodMat);
      addBox(group, w * 0.92, 0.055, d * 0.9, 0, seatY, 0, primaryMat);
      const backH = h - seatY;
      addBox(group, w * 0.88, backH * 0.52, 0.045, 0, seatY + backH * 0.72, -d * 0.41, primaryMat);
      addCyl(group, 0.018, 0.018, backH * 0.72, 8, -w * 0.32, seatY + backH * 0.36, -d * 0.4, woodMat);
      addCyl(group, 0.018, 0.018, backH * 0.72, 8, w * 0.32, seatY + backH * 0.36, -d * 0.4, woodMat);
      break;
    }

    case 'kitchen_counter':
    case 'kitchen_island': {
      const toeH = 0.1;
      const topH = 0.048;
      const bodyH = Math.max(0.4, h - toeH - topH);
      addBox(group, w * 0.96, toeH, d * 0.88, 0, toeH * 0.5, -d * 0.04, darkMetalMat);
      addBox(group, w * 0.98, bodyH, d * 0.94, 0, toeH + bodyH * 0.5, 0, primaryMat);
      // Stone countertop with subtle overhang
      const stoneTop = makeStd(
        theme === 'blueprint' ? 0x5c96cc : theme === 'minimal' ? 0xf5f6f7 : 0xebeef2,
        0.36,
        0.04
      );
      addBox(group, w, topH, d, 0, toeH + bodyH + topH * 0.5, 0, stoneTop);
      // Recessed cabinet door seam handles (capped for very wide industrial counters)
      const doors = Math.min(18, Math.max(2, Math.round(w / 0.55)));
      for (let i = 0; i < doors; i++) {
        const dx = -w * 0.5 + ((i + 0.5) * w) / doors;
        addBox(group, 0.016, 0.16, 0.02, dx + 0.08, toeH + bodyH * 0.65, d * 0.48, metalMat);
      }
      if (obj.category === 'kitchen_island') {
        // Under-mount sink basin & gooseneck faucet accent
        addBox(group, Math.min(0.58, w * 0.35), 0.03, Math.min(0.42, d * 0.44), -w * 0.18, h - 0.01, -0.02, darkMetalMat);
        addCyl(group, 0.014, 0.018, 0.24, 10, -w * 0.18, h + 0.12, -d * 0.24, metalMat);
        addBox(group, 0.024, 0.024, 0.16, -w * 0.18, h + 0.23, -d * 0.17, metalMat);
      }
      break;
    }

    case 'stove': {
      addBox(group, w, h - 0.04, d, 0, (h - 0.04) * 0.5, 0, darkMetalMat);
      addBox(group, w * 0.98, 0.04, d, 0, h - 0.02, 0, metalMat);
      // 4 induction burners
      const bx = [-w * 0.23, w * 0.23];
      const bz = [-d * 0.18, d * 0.2];
      for (const x of bx) {
        for (const z of bz) {
          addCyl(group, 0.1, 0.1, 0.015, 16, x, h + 0.008, z, makeStd(0x16191e, 0.22, 0.65));
        }
      }
      // Oven door glass window & bar handle
      addBox(group, w * 0.78, h * 0.42, 0.025, 0, h * 0.38, d * 0.5 + 0.01, makeStd(0x11151b, 0.12, 0.3));
      addBox(group, w * 0.68, 0.025, 0.04, 0, h * 0.66, d * 0.5 + 0.035, metalMat);
      break;
    }

    case 'fridge': {
      addBox(group, w, h, d * 0.92, 0, h * 0.5, -d * 0.04, primaryMat);
      // French doors upper + freezer drawer lower
      const splitY = h * 0.34;
      addBox(group, w * 0.96, splitY - 0.03, 0.05, 0, splitY * 0.5, d * 0.46, metalMat);
      addBox(group, w * 0.47, h - splitY - 0.04, 0.05, -w * 0.245, splitY + (h - splitY) * 0.5, d * 0.46, metalMat);
      addBox(group, w * 0.47, h - splitY - 0.04, 0.05, w * 0.245, splitY + (h - splitY) * 0.5, d * 0.46, metalMat);
      // Handles
      addBox(group, 0.022, h * 0.34, 0.04, -0.05, h * 0.66, d * 0.51, darkMetalMat);
      addBox(group, 0.022, h * 0.34, 0.04, 0.05, h * 0.66, d * 0.51, darkMetalMat);
      addBox(group, w * 0.55, 0.022, 0.04, 0, splitY - 0.06, d * 0.51, darkMetalMat);
      break;
    }

    case 'toilet': {
      // Sculpted ceramic base, bowl, tank, lid
      addCyl(group, 0.14, 0.16, h * 0.48, 16, 0, h * 0.24, d * 0.08, ceramicMat);
      addBox(group, w * 0.86, h * 0.5, d * 0.3, 0, h * 0.72, -d * 0.32, ceramicMat);
      addBox(group, w * 0.9, 0.045, d * 0.34, 0, h * 0.98, -d * 0.32, ceramicMat);
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(w * 0.45, w * 0.3, h * 0.24, 20),
        ceramicMat
      );
      bowl.scale.set(0.95, 1, 1.25);
      bowl.position.set(0, h * 0.46, d * 0.12);
      bowl.castShadow = true;
      bowl.receiveShadow = true;
      group.add(bowl);
      // Seat lid
      addCyl(group, w * 0.42, w * 0.42, 0.032, 18, 0, h * 0.59, d * 0.12, ceramicMat);
      // Flush button
      addCyl(group, 0.035, 0.035, 0.015, 12, 0, h + 0.008, -d * 0.32, metalMat);
      break;
    }

    case 'bathtub': {
      const shellMat = ceramicMat;
      addBox(group, w, h * 0.2, d, 0, h * 0.1, 0, shellMat);
      // Four rim walls forming recessed basin
      const rim = 0.09;
      addBox(group, w, h * 0.8, rim, 0, h * 0.6, -d * 0.5 + rim * 0.5, shellMat);
      addBox(group, w, h * 0.8, rim, 0, h * 0.6, d * 0.5 - rim * 0.5, shellMat);
      addBox(group, rim, h * 0.8, d - rim * 2, -w * 0.5 + rim * 0.5, h * 0.6, 0, shellMat);
      addBox(group, rim, h * 0.8, d - rim * 2, w * 0.5 - rim * 0.5, h * 0.6, 0, shellMat);
      // Subtle translucent water surface inside
      const waterMat = makeStd(theme === 'blueprint' ? 0x4ca3e8 : 0xb9dced, 0.08, 0.1, {
        transparent: true,
        opacity: 0.72,
      });
      addBox(group, w - rim * 2.1, 0.02, d - rim * 2.1, 0, h * 0.68, 0, waterMat, false);
      // Chrome deck faucet
      addCyl(group, 0.02, 0.024, 0.16, 10, -w * 0.43, h + 0.08, 0, metalMat);
      addBox(group, 0.14, 0.022, 0.03, -w * 0.38, h + 0.15, 0, metalMat);
      break;
    }

    case 'shower': {
      // Raised tray + two glass enclosure walls + overhead rain shower head
      addBox(group, w, 0.08, d, 0, 0.04, 0, ceramicMat);
      addBox(group, w, h - 0.08, 0.025, 0, 0.08 + (h - 0.08) * 0.5, d * 0.5 - 0.015, glassMat, false);
      addBox(group, 0.025, h - 0.08, d, -w * 0.5 + 0.015, 0.08 + (h - 0.08) * 0.5, 0, glassMat, false);
      // Top frame rail
      addBox(group, w, 0.035, 0.035, 0, h - 0.018, d * 0.5 - 0.018, darkMetalMat);
      addBox(group, 0.035, 0.035, d, -w * 0.5 + 0.018, h - 0.018, 0, darkMetalMat);
      // Rain shower column & head
      addCyl(group, 0.015, 0.015, h * 0.85, 8, w * 0.42, h * 0.48, -d * 0.42, metalMat);
      addCyl(group, 0.12, 0.12, 0.02, 16, w * 0.25, h * 0.88, -d * 0.25, metalMat);
      break;
    }

    case 'vanity':
    case 'sink': {
      const cabH = h * 0.72;
      addBox(group, w * 0.96, cabH, d * 0.94, 0, 0.1 + cabH * 0.5, 0, primaryMat);
      addBox(group, w, 0.05, d, 0, 0.1 + cabH + 0.025, 0, ceramicMat);
      // Basin & faucet
      addBox(group, Math.min(0.48, w * 0.52), 0.05, d * 0.62, 0, 0.1 + cabH + 0.04, 0.02, makeStd(0xcfd6dc, 0.2, 0.05));
      addCyl(group, 0.014, 0.018, 0.18, 10, 0, 0.1 + cabH + 0.12, -d * 0.34, metalMat);
      addBox(group, 0.022, 0.022, 0.12, 0, 0.1 + cabH + 0.21, -d * 0.28, metalMat);
      if (obj.category === 'vanity') {
        // Framed wall mirror above vanity
        addBox(group, w * 0.76, 0.72, 0.03, 0, h + 0.52, -d * 0.45, metalMat);
        addBox(group, w * 0.7, 0.66, 0.02, 0, h + 0.52, -d * 0.43, makeStd(0xdde8f0, 0.06, 0.92));
      }
      break;
    }

    case 'wardrobe':
    case 'cabinet': {
      addBox(group, w, 0.08, d * 0.92, 0, 0.04, 0, darkMetalMat);
      addBox(group, w, h - 0.08, d, 0, 0.08 + (h - 0.08) * 0.5, 0, primaryMat);
      const panels = Math.min(14, Math.max(2, Math.round(w / 0.65)));
      for (let i = 0; i < panels; i++) {
        const px = -w * 0.5 + ((i + 0.5) * w) / panels;
        addBox(group, 0.018, Math.min(0.32, h * 0.2), 0.025, px + 0.04, h * 0.52, d * 0.51, metalMat);
      }
      break;
    }

    case 'bookshelf': {
      const sideT = 0.035;
      addBox(group, sideT, h, d, -w * 0.5 + sideT * 0.5, h * 0.5, 0, woodMat);
      addBox(group, sideT, h, d, w * 0.5 - sideT * 0.5, h * 0.5, 0, woodMat);
      addBox(group, w, h, 0.025, 0, h * 0.5, -d * 0.5 + 0.012, woodMat);
      const shelves = 4;
      const bookColors = [0x475569, 0x7c8b99, 0xa87654, 0x5c7460, 0xcbc2b3];
      for (let i = 0; i <= shelves; i++) {
        const sy = 0.08 + (i / shelves) * (h - 0.12);
        addBox(group, w, 0.032, d, 0, sy, 0, woodMat);
        if (i < shelves) {
          for (let b = 0; b < 4; b++) {
            const bh = 0.18 + ((i + b) % 3) * 0.04;
            const bx = -w * 0.34 + b * (w * 0.22);
            addBox(
              group,
              Math.max(0.06, w * 0.14),
              bh,
              d * 0.62,
              bx,
              sy + 0.016 + bh * 0.5,
              0.02,
              makeStd(theme === 'minimal' ? 0xd0d5dc : bookColors[(i + b) % bookColors.length], 0.85, 0)
            );
          }
        }
      }
      break;
    }

    case 'tv_unit': {
      addFourLegs(group, w * 0.92, d * 0.85, 0.14, 0.02, 0.08, 0.08, darkMetalMat);
      addBox(group, w, h - 0.14, d, 0, 0.14 + (h - 0.14) * 0.5, 0, woodMat);
      // Flat panel display mounted on sleek pedestal
      addBox(group, 0.28, 0.02, 0.18, 0, h + 0.01, -0.02, darkMetalMat);
      addBox(group, 0.06, 0.16, 0.03, 0, h + 0.09, -0.04, darkMetalMat);
      addBox(group, Math.min(w * 0.84, 1.38), 0.78, 0.04, 0, h + 0.52, -0.04, makeStd(0x14181f, 0.18, 0.6));
      break;
    }

    case 'plant': {
      const potH = h * 0.34;
      const potR = Math.min(w, d) * 0.38;
      // Planter pot + soil disc
      addCyl(group, potR, potR * 0.74, potH, 16, 0, potH * 0.5, 0, ceramicMat);
      addCyl(group, potR * 0.88, potR * 0.88, 0.03, 14, 0, potH - 0.01, 0, makeStd(0x3f342c, 0.95, 0));
      // Trunk stem
      addCyl(group, 0.024, 0.036, h * 0.42, 8, 0, potH + h * 0.2, 0, woodMat);
      // Layered foliage crown with subtle color variation
      const leafTones =
        theme === 'minimal'
          ? [0xcfd4da, 0xbec5cd, 0xdee2e6]
          : theme === 'blueprint'
            ? [0x3d7aa8, 0x2d6491, 0x5d9cc9]
            : [0x3f6b47, 0x527d53, 0x618d5b];
      const clusters: Array<[number, number, number, number]> = [
        [0, potH + h * 0.48, 0, potR * 1.15],
        [potR * 0.48, potH + h * 0.4, potR * 0.25, potR * 0.82],
        [-potR * 0.45, potH + h * 0.42, -potR * 0.28, potR * 0.78],
        [potR * 0.18, potH + h * 0.62, -potR * 0.22, potR * 0.74],
      ];
      clusters.forEach(([cx, cy, cz, cr], idx) => {
        const crown = new THREE.Mesh(
          new THREE.IcosahedronGeometry(cr, 1),
          makeStd(leafTones[idx % leafTones.length], 0.82, 0)
        );
        crown.position.set(cx, cy, cz);
        crown.scale.set(1, 0.82, 1);
        crown.castShadow = true;
        group.add(crown);
      });
      break;
    }

    case 'rug': {
      const rugMat =
        theme === 'daylight'
          ? makeStd(0xffffff, 0.96, 0, {
              map: textures.rugColor,
              polygonOffset: true,
              polygonOffsetFactor: -1,
              polygonOffsetUnits: -1,
            })
          : makeStd(resolveColor(baseHex, theme, 'secondary'), 0.95, 0, {
              polygonOffset: true,
              polygonOffsetFactor: -1,
              polygonOffsetUnits: -1,
            });
      addBox(group, w, 0.022, d, 0, 0.024, 0, rugMat, false, true);
      break;
    }

    case 'lamp': {
      addCyl(group, 0.18, 0.2, 0.03, 18, 0, 0.015, 0, darkMetalMat);
      addCyl(group, 0.016, 0.02, h - 0.28, 10, 0, (h - 0.28) * 0.5 + 0.02, 0, metalMat);
      const shadeMat = makeStd(theme === 'blueprint' ? 0x99ccf7 : 0xf4ead6, 0.72, 0, {
        emissive: theme === 'blueprint' ? 0x2c6eb3 : 0xffe4b5,
        emissiveIntensity: 0.35,
      });
      addCyl(group, 0.17, 0.23, 0.34, 18, 0, h - 0.17, 0, shadeMat);
      break;
    }

    case 'door': {
      const dh = Math.max(0.32, h * wallHeightScale * 0.88);
      const frameT = 0.06;
      const frameD = Math.max(0.28, d + 0.08);
      // Left & right jambs + top header
      addBox(group, frameT, dh, frameD, -w * 0.5 + frameT * 0.5, dh * 0.5, 0, darkMetalMat);
      addBox(group, frameT, dh, frameD, w * 0.5 - frameT * 0.5, dh * 0.5, 0, darkMetalMat);
      addBox(group, w, frameT, frameD, 0, dh - frameT * 0.5, 0, darkMetalMat);
      // Slightly ajar hinged door leaf with lever handle
      const pivot = new THREE.Group();
      pivot.position.set(-w * 0.5 + frameT, 0, 0);
      pivot.rotation.y = 0.52;
      const leafW = Math.max(0.2, w - frameT * 2);
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(leafW, dh - frameT, 0.048),
        primaryMat
      );
      leaf.position.set(leafW * 0.5, (dh - frameT) * 0.5, 0);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      pivot.add(leaf);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.12), metalMat);
      handle.position.set(leafW - 0.12, Math.min(0.95, dh * 0.52), 0);
      pivot.add(handle);
      group.add(pivot);
      break;
    }

    case 'window': {
      const maxWallH = 2.75 * wallHeightScale;
      const sillY = wallHeightScale < 0.25 ? 0.06 : Math.min(0.75, maxWallH * 0.28);
      const wh = Math.max(0.18, Math.min(h * wallHeightScale * 0.85, maxWallH - sillY - 0.08));
      const fThick = Math.max(0.28, d + 0.06);
      // Outer aluminum window frame
      addBox(group, w, 0.05, fThick, 0, sillY + 0.025, 0, darkMetalMat);
      addBox(group, w, 0.05, fThick, 0, sillY + wh - 0.025, 0, darkMetalMat);
      addBox(group, 0.055, wh, fThick, -w * 0.5 + 0.027, sillY + wh * 0.5, 0, darkMetalMat);
      addBox(group, 0.055, wh, fThick, w * 0.5 - 0.027, sillY + wh * 0.5, 0, darkMetalMat);
      // Center vertical mullion
      addBox(group, 0.036, wh - 0.08, fThick * 0.65, 0, sillY + wh * 0.5, 0, darkMetalMat);
      // Glass pane
      const pane = addBox(group, w - 0.09, wh - 0.08, 0.04, 0, sillY + wh * 0.5, 0, glassMat, false, false);
      pane.renderOrder = 3;
      break;
    }

    case 'column': {
      const ch = Math.max(0.4, h * wallHeightScale);
      addBox(group, w * 1.12, 0.12, d * 1.12, 0, 0.06, 0, darkMetalMat);
      addBox(group, w, ch, d, 0, ch * 0.5, 0, primaryMat);
      addBox(group, w * 1.12, 0.08, d * 1.12, 0, ch - 0.04, 0, darkMetalMat);
      break;
    }

    case 'beam': {
      // Overhead structural steel roof truss (cleanly respects cutaway wall scaling)
      const swapAxes = d > w * 1.2;
      const bSub = new THREE.Group();
      const span = Math.max(0.6, swapAxes ? d : w);
      const thick = Math.max(0.14, Math.min(0.5, swapAxes ? w : d));
      const trussH = Math.max(0.32, Math.min(1.1, h));
      const refWallH = Number.isFinite(wallHeightM) ? Math.max(2.1, wallHeightM!) : 2.75;
      const mountY = Math.max(0.55, refWallH * wallHeightScale - trussH - 0.1);
      if (swapAxes) bSub.rotation.y = Math.PI * 0.5;
      addBox(bSub, span, 0.08, thick, 0, mountY + trussH, 0, darkMetalMat);
      addBox(bSub, span, 0.08, thick, 0, mountY, 0, darkMetalMat);
      const bays = Math.max(3, Math.min(12, Math.round(span / 1.8)));
      const bayLen = span / bays;
      for (let i = 0; i <= bays; i++) {
        const bx = -span * 0.5 + i * bayLen;
        addBox(bSub, 0.06, trussH, thick * 0.72, bx, mountY + trussH * 0.5, 0, primaryMat);
      }
      group.add(bSub);
      break;
    }

    case 'stairs': {
      const steps = 10;
      const stepH = h / steps;
      const stepD = d / steps;
      for (let i = 0; i < steps; i++) {
        addBox(
          group,
          w,
          stepH * (i + 1),
          stepD * 0.96,
          0,
          (stepH * (i + 1)) * 0.5,
          -d * 0.5 + stepD * (i + 0.5),
          primaryMat
        );
      }
      // Subtle handrail
      addBox(group, 0.045, 0.045, d, w * 0.46, h * 0.5 + 0.85, 0, darkMetalMat);
      break;
    }

    case 'car': {
      // Auto-orient vehicle chassis along the longer horizontal footprint axis so sideways boxes never look squished.
      const swapAxes = w > d * 1.2;
      const carSub = new THREE.Group();
      const cw = Math.max(1.2, Math.min(2.6, swapAxes ? d : w));
      const cl = Math.max(2.4, Math.min(5.6, swapAxes ? w : d));
      const ch = Math.max(1.2, Math.min(2.2, h));
      if (swapAxes) carSub.rotation.y = Math.PI * 0.5;

      const bodyPaint = new THREE.MeshPhysicalMaterial({
        color: resolveColor(baseHex, theme, 'primary'),
        roughness: theme === 'minimal' ? 0.45 : 0.24,
        metalness: theme === 'minimal' ? 0.1 : 0.55,
        clearcoat: theme === 'minimal' ? 0.2 : 0.85,
        clearcoatRoughness: 0.18,
      });
      const tireMat = makeStd(theme === 'blueprint' ? 0x162b47 : 0x1f242b, 0.9, 0.02);
      const rimMat = makeStd(theme === 'blueprint' ? 0x7cb8ed : 0xd0d6dc, 0.25, 0.85);
      const winMat = makeStd(theme === 'blueprint' ? 0x4ea3e8 : 0x263442, 0.1, 0.35, {
        transparent: true,
        opacity: 0.88,
      });
      const headlightMat = makeStd(theme === 'blueprint' ? 0xbbe0ff : 0xfff5d6, 0.18, 0.2, {
        emissive: theme === 'blueprint' ? 0x60a5fa : 0xffe8a3,
        emissiveIntensity: 0.65,
      });
      const taillightMat = makeStd(theme === 'blueprint' ? 0x60a5fa : 0xdc2626, 0.22, 0.2, {
        emissive: theme === 'blueprint' ? 0x3b82f6 : 0xb91c1c,
        emissiveIntensity: 0.55,
      });

      const wheelR = Math.min(0.36, ch * 0.24);
      const wheelW = 0.22;
      const bodyBaseY = wheelR * 0.78;
      const lowerH = ch * 0.38;
      const cabinH = ch * 0.34;

      // Four wheels with alloy rims
      const wheelXs = [-cw * 0.46, cw * 0.46];
      const wheelZs = [-cl * 0.31, cl * 0.31];
      for (const wx of wheelXs) {
        for (const wz of wheelZs) {
          const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 18), tireMat);
          tire.rotation.z = Math.PI * 0.5;
          tire.position.set(wx, wheelR, wz);
          tire.castShadow = true;
          carSub.add(tire);

          const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.58, wheelR * 0.58, wheelW + 0.02, 12), rimMat);
          rim.rotation.z = Math.PI * 0.5;
          rim.position.set(wx, wheelR, wz);
          carSub.add(rim);
        }
      }

      // Lower sculpted body & subtle bumpers
      addBox(carSub, cw, lowerH, cl * 0.96, 0, bodyBaseY + lowerH * 0.5, 0, bodyPaint);
      addBox(carSub, cw * 0.94, lowerH * 0.45, cl, 0, bodyBaseY + lowerH * 0.28, 0, darkMetalMat);

      // Upper greenhouse cabin & glazing
      const cabinL = cl * 0.52;
      const cabinZ = -cl * 0.04;
      addBox(carSub, cw * 0.84, cabinH, cabinL, 0, bodyBaseY + lowerH + cabinH * 0.44, cabinZ, winMat);
      // Roof cap painted to match chassis
      addBox(carSub, cw * 0.8, 0.075, cabinL * 0.78, 0, bodyBaseY + lowerH + cabinH * 0.9, cabinZ - 0.04, bodyPaint);

      // Sloped windshield & rear glass panels
      const windShield = addBox(carSub, cw * 0.8, cabinH * 0.95, 0.06, 0, bodyBaseY + lowerH + cabinH * 0.42, cabinZ + cabinL * 0.52, winMat);
      windShield.rotation.x = -0.45;
      const rearGlass = addBox(carSub, cw * 0.8, cabinH * 0.92, 0.06, 0, bodyBaseY + lowerH + cabinH * 0.42, cabinZ - cabinL * 0.52, winMat);
      rearGlass.rotation.x = 0.42;

      // Side mirrors
      addBox(carSub, 0.14, 0.09, 0.1, -cw * 0.5, bodyBaseY + lowerH + 0.08, cabinZ + cabinL * 0.34, bodyPaint);
      addBox(carSub, 0.14, 0.09, 0.1, cw * 0.5, bodyBaseY + lowerH + 0.08, cabinZ + cabinL * 0.34, bodyPaint);

      // Front grille & headlights (+Z = front)
      addBox(carSub, cw * 0.42, lowerH * 0.34, 0.04, 0, bodyBaseY + lowerH * 0.42, cl * 0.5 + 0.01, darkMetalMat);
      addBox(carSub, cw * 0.2, 0.1, 0.05, -cw * 0.32, bodyBaseY + lowerH * 0.62, cl * 0.49, headlightMat, false);
      addBox(carSub, cw * 0.2, 0.1, 0.05, cw * 0.32, bodyBaseY + lowerH * 0.62, cl * 0.49, headlightMat, false);

      // Rear taillights (-Z = rear)
      addBox(carSub, cw * 0.22, 0.09, 0.05, -cw * 0.32, bodyBaseY + lowerH * 0.64, -cl * 0.49, taillightMat, false);
      addBox(carSub, cw * 0.22, 0.09, 0.05, cw * 0.32, bodyBaseY + lowerH * 0.64, -cl * 0.49, taillightMat, false);

      group.add(carSub);
      break;
    }

    case 'motorcycle': {
      const swapAxes = w > d * 1.25;
      const motoSub = new THREE.Group();
      const mw = Math.max(0.45, swapAxes ? d : w);
      const ml = Math.max(1.5, swapAxes ? w : d);
      if (swapAxes) motoSub.rotation.y = Math.PI * 0.5;
      const tireMat = makeStd(0x1f242b, 0.9, 0.05);
      const wr = Math.min(0.32, h * 0.29);
      for (const wz of [-ml * 0.34, ml * 0.34]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(wr, wr, 0.12, 16), tireMat);
        wheel.rotation.z = Math.PI * 0.5;
        wheel.position.set(0, wr, wz);
        wheel.castShadow = true;
        motoSub.add(wheel);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(wr * 0.58, wr * 0.58, 0.14, 10), metalMat);
        rim.rotation.z = Math.PI * 0.5;
        rim.position.set(0, wr, wz);
        motoSub.add(rim);
      }
      // Engine block, sculpted tank, seat, fork & handlebars
      addBox(motoSub, mw * 0.44, wr * 0.85, ml * 0.42, 0, wr * 1.05, 0, darkMetalMat);
      addBox(motoSub, mw * 0.52, wr * 0.72, ml * 0.26, 0, wr * 1.65, ml * 0.08, primaryMat);
      addBox(motoSub, mw * 0.42, 0.14, ml * 0.3, 0, wr * 1.5, -ml * 0.16, tireMat);
      addBox(motoSub, mw * 0.92, 0.06, 0.06, 0, h * 0.88, ml * 0.22, darkMetalMat);
      addCyl(motoSub, 0.025, 0.025, h * 0.58, 8, 0, wr * 1.5, ml * 0.28, metalMat);
      addCyl(motoSub, 0.07, 0.07, 0.08, 12, 0, h * 0.76, ml * 0.34, makeStd(0xfff5d6, 0.2, 0.2, { emissive: 0xffe8a3, emissiveIntensity: 0.4 }));
      group.add(motoSub);
      break;
    }

    case 'bicycle': {
      const swapAxes = w > d * 1.25;
      const bikeSub = new THREE.Group();
      const bl = Math.max(1.3, swapAxes ? w : d);
      if (swapAxes) bikeSub.rotation.y = Math.PI * 0.5;
      const tireMat = makeStd(0x1f242b, 0.9, 0.05);
      const wr = Math.min(0.32, h * 0.31);
      for (const wz of [-bl * 0.34, bl * 0.34]) {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(wr, 0.028, 8, 20), tireMat);
        wheel.rotation.y = Math.PI * 0.5;
        wheel.position.set(0, wr, wz);
        wheel.castShadow = true;
        bikeSub.add(wheel);
      }
      // Frame bars, seat post & handlebars
      addBox(bikeSub, 0.04, 0.045, bl * 0.58, 0, wr * 1.68, 0, primaryMat);
      addBox(bikeSub, 0.04, wr * 1.25, 0.04, 0, wr * 1.4, -bl * 0.08, primaryMat);
      addBox(bikeSub, 0.14, 0.05, 0.24, 0, wr * 2.1, -bl * 0.08, darkMetalMat);
      addBox(bikeSub, 0.04, wr * 1.45, 0.04, 0, wr * 1.4, bl * 0.26, primaryMat);
      addBox(bikeSub, 0.54, 0.035, 0.035, 0, wr * 2.25, bl * 0.26, darkMetalMat);
      group.add(bikeSub);
      break;
    }

    case 'garage_door': {
      const maxWallH = 2.75 * wallHeightScale;
      const dh = Math.max(0.32, Math.min(h * wallHeightScale * 0.92, maxWallH - 0.04));
      const frameT = 0.07;
      const frameD = Math.max(0.28, d + 0.08);
      addBox(group, frameT, dh, frameD, -w * 0.5 + frameT * 0.5, dh * 0.5, 0, darkMetalMat);
      addBox(group, frameT, dh, frameD, w * 0.5 - frameT * 0.5, dh * 0.5, 0, darkMetalMat);
      addBox(group, w, frameT, frameD, 0, dh - frameT * 0.5, 0, darkMetalMat);
      // Ribbed sectional overhead panels
      const panelCount = 4;
      const innerW = Math.max(0.4, w - frameT * 2);
      const panelH = (dh - frameT) / panelCount;
      for (let i = 0; i < panelCount; i++) {
        addBox(group, innerW, panelH - 0.02, 0.06, 0, panelH * (i + 0.5), 0, primaryMat);
      }
      // Subtle top row window lites
      if (dh > 1.1) {
        const lites = 3;
        const liteW = (innerW * 0.72) / lites;
        for (let i = 0; i < lites; i++) {
          const lx = -innerW * 0.36 + liteW * (i + 0.5);
          addBox(group, liteW * 0.78, panelH * 0.48, 0.075, lx, dh - frameT - panelH * 0.5, 0, glassMat, false, false);
        }
      }
      break;
    }

    case 'washer':
    case 'dryer': {
      addBox(group, w, h, d, 0, h * 0.5, 0, primaryMat);
      // Top control fascia
      addBox(group, w * 0.96, h * 0.16, 0.03, 0, h * 0.88, d * 0.5 + 0.008, darkMetalMat);
      addCyl(group, 0.035, 0.035, 0.03, 12, -w * 0.25, h * 0.88, d * 0.5 + 0.02, metalMat);
      // Circular front-load drum ring & glass door
      const drumR = Math.min(w, h) * 0.32;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(drumR, 0.032, 10, 22),
        metalMat
      );
      ring.position.set(0, h * 0.44, d * 0.5 + 0.02);
      group.add(ring);
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(drumR * 0.92, drumR * 0.92, 0.02, 20),
        makeStd(obj.category === 'washer' ? 0x1e293b : 0x374151, 0.14, 0.35)
      );
      drum.rotation.x = Math.PI * 0.5;
      drum.position.set(0, h * 0.44, d * 0.5 + 0.015);
      group.add(drum);
      break;
    }

    case 'fireplace': {
      // Masonry hearth base
      addBox(group, w * 1.08, 0.14, d * 1.15, 0, 0.07, 0.04, darkMetalMat);
      // Surround pillars & mantle shelf
      addBox(group, w, h - 0.14, d * 0.86, 0, 0.14 + (h - 0.14) * 0.5, -d * 0.06, primaryMat);
      addBox(group, w * 1.06, 0.09, d, 0, h - 0.045, 0, woodMat);
      // Recessed firebox & warm glowing ember bar
      addBox(group, w * 0.62, h * 0.54, d * 0.24, 0, 0.14 + h * 0.28, d * 0.36, makeStd(0x11151b, 0.9, 0.1));
      addBox(
        group,
        w * 0.46,
        0.09,
        0.12,
        0,
        0.21,
        d * 0.38,
        makeStd(theme === 'blueprint' ? 0x3b82f6 : 0xf97316, 0.3, 0, {
          emissive: theme === 'blueprint' ? 0x2563eb : 0xea580c,
          emissiveIntensity: 0.75,
        }),
        false
      );
      break;
    }

    case 'pool': {
      const copingMat = makeStd(theme === 'blueprint' ? 0x4b749f : 0xe2ddd4, 0.72, 0.02);
      const waterMat = makeStd(theme === 'blueprint' ? 0x2f81c9 : 0x38a3c7, 0.08, 0.18, {
        transparent: true,
        opacity: 0.86,
      });
      const border = Math.min(0.28, Math.min(w, d) * 0.1);
      addBox(group, w, h * 0.85, d, 0, h * 0.425, 0, makeStd(0x1e6f8c, 0.6, 0));
      addBox(group, w, h, border, 0, h * 0.5, -d * 0.5 + border * 0.5, copingMat);
      addBox(group, w, h, border, 0, h * 0.5, d * 0.5 - border * 0.5, copingMat);
      addBox(group, border, h, d - border * 2, -w * 0.5 + border * 0.5, h * 0.5, 0, copingMat);
      addBox(group, border, h, d - border * 2, w * 0.5 - border * 0.5, h * 0.5, 0, copingMat);
      addBox(group, w - border * 2.02, 0.03, d - border * 2.02, 0, h * 0.86, 0, waterMat, false, true);
      break;
    }

    case 'tree': {
      const trunkH = h * 0.44;
      const trunkR = Math.max(0.08, Math.min(w, d) * 0.09);
      addCyl(group, trunkR * 0.72, trunkR, trunkH, 10, 0, trunkH * 0.5, 0, woodMat);
      const rMain = Math.min(w, d) * 0.42;
      const tones =
        theme === 'minimal'
          ? [0xcfd4da, 0xbec5cd, 0xdee2e6]
          : theme === 'blueprint'
            ? [0x3d7aa8, 0x2d6491, 0x5d9cc9]
            : [0x3d6b43, 0x4f7d4d, 0x628f58];
      const clusters: Array<[number, number, number, number]> = [
        [0, trunkH + rMain * 0.75, 0, rMain * 0.92],
        [rMain * 0.45, trunkH + rMain * 0.45, rMain * 0.25, rMain * 0.65],
        [-rMain * 0.44, trunkH + rMain * 0.5, -rMain * 0.22, rMain * 0.62],
        [rMain * 0.14, trunkH + rMain * 0.98, -rMain * 0.28, rMain * 0.6],
        [-rMain * 0.22, trunkH + rMain * 0.82, rMain * 0.35, rMain * 0.55],
      ];
      clusters.forEach(([cx, cy, cz, cr], idx) => {
        const crown = new THREE.Mesh(
          new THREE.IcosahedronGeometry(cr, 1),
          makeStd(tones[idx % tones.length], 0.84, 0)
        );
        crown.position.set(cx, cy, cz);
        crown.scale.set(1, 0.8, 1);
        crown.castShadow = true;
        group.add(crown);
      });
      break;
    }

    case 'bush': {
      const tones =
        theme === 'minimal'
          ? [0xcfd4da, 0xbec5cd]
          : theme === 'blueprint'
            ? [0x356e99, 0x4882ad]
            : [0x457347, 0x588754];
      const count = Math.max(2, Math.min(5, Math.round(Math.max(w, d) / 0.55)));
      const alongX = w >= d;
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0 : i / (count - 1) - 0.5;
        const r = Math.min(0.55, Math.min(w, d) * 0.52);
        const shrub = new THREE.Mesh(
          new THREE.IcosahedronGeometry(r, 1),
          makeStd(tones[i % tones.length], 0.88, 0)
        );
        shrub.position.set(
          alongX ? t * Math.max(0.2, w - r * 1.4) : 0,
          Math.min(h * 0.5, r * 0.72),
          alongX ? 0 : t * Math.max(0.2, d - r * 1.4)
        );
        shrub.scale.set(1, Math.max(0.55, h / (r * 2.1)), 1);
        shrub.castShadow = true;
        group.add(shrub);
      }
      break;
    }

    case 'bench': {
      const seatY = h * 0.54;
      addBox(group, 0.08, seatY, d * 0.84, -w * 0.4, seatY * 0.5, 0, darkMetalMat);
      addBox(group, 0.08, seatY, d * 0.84, w * 0.4, seatY * 0.5, 0, darkMetalMat);
      addBox(group, w, 0.06, d * 0.72, 0, seatY, d * 0.06, primaryMat);
      addBox(group, w, h * 0.32, 0.055, 0, seatY + h * 0.28, -d * 0.32, primaryMat);
      break;
    }

    case 'fence': {
      const swapAxes = d > w * 1.3;
      const fSub = new THREE.Group();
      const fl = swapAxes ? d : w;
      const ft = Math.min(0.18, swapAxes ? w : d);
      if (swapAxes) fSub.rotation.y = Math.PI * 0.5;
      const postCount = Math.max(2, Math.round(fl / 1.4) + 1);
      for (let i = 0; i < postCount; i++) {
        const px = -fl * 0.5 + (i / (postCount - 1)) * fl;
        addBox(fSub, ft, h, ft, px, h * 0.5, 0, darkMetalMat);
      }
      addBox(fSub, fl, 0.06, ft * 0.55, 0, h * 0.82, 0, primaryMat);
      addBox(fSub, fl, 0.06, ft * 0.55, 0, h * 0.24, 0, primaryMat);
      const pickets = Math.max(4, Math.min(20, Math.round(fl / 0.24)));
      for (let i = 0; i < pickets; i++) {
        const px = -fl * 0.48 + (i / Math.max(1, pickets - 1)) * fl * 0.96;
        addBox(fSub, 0.045, h * 0.92, 0.025, px, h * 0.48, 0, primaryMat);
      }
      group.add(fSub);
      break;
    }

    case 'patio_umbrella': {
      addCyl(group, 0.3, 0.36, 0.1, 12, 0, 0.05, 0, darkMetalMat);
      addCyl(group, 0.032, 0.038, h * 0.86, 10, 0, h * 0.46, 0, metalMat);
      const canopyR = Math.min(w, d) * 0.5;
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(canopyR, h * 0.24, 8),
        primaryMat
      );
      canopy.position.set(0, h * 0.88, 0);
      canopy.castShadow = true;
      canopy.receiveShadow = true;
      group.add(canopy);
      break;
    }

    case 'piano': {
      const bodyMat = makeStd(resolveColor(baseHex, theme, 'primary'), 0.22, 0.15);
      addFourLegs(group, w * 0.86, d * 0.86, h * 0.62, 0.042, 0.12, 0.12, bodyMat);
      addBox(group, w * 0.92, h * 0.36, d * 0.8, 0, h * 0.78, -d * 0.08, bodyMat);
      // Keybed with ivory & ebony strip
      addBox(group, w * 0.88, 0.1, d * 0.28, 0, h * 0.68, d * 0.36, bodyMat);
      addBox(group, w * 0.8, 0.035, d * 0.16, 0, h * 0.74, d * 0.4, makeStd(0xf8fafc, 0.3, 0));
      addBox(group, w * 0.74, 0.028, d * 0.07, 0, h * 0.76, d * 0.36, makeStd(0x111827, 0.3, 0.1));
      break;
    }

    case 'gym_equipment': {
      // Modern treadmill silhouette: running deck + side rails + angled console
      const swapAxes = w > d * 1.25;
      const gSub = new THREE.Group();
      const gw = Math.max(0.6, swapAxes ? d : w);
      const gl = Math.max(1.2, swapAxes ? w : d);
      if (swapAxes) gSub.rotation.y = Math.PI * 0.5;
      addBox(gSub, gw, 0.16, gl, 0, 0.08, 0, darkMetalMat);
      addBox(gSub, gw * 0.74, 0.04, gl * 0.86, 0, 0.17, -gl * 0.04, makeStd(0x181c22, 0.92, 0.05));
      addBox(gSub, 0.07, h * 0.88, 0.07, -gw * 0.42, h * 0.48, gl * 0.38, metalMat);
      addBox(gSub, 0.07, h * 0.88, 0.07, gw * 0.42, h * 0.48, gl * 0.38, metalMat);
      addBox(gSub, gw * 0.92, 0.06, 0.48, -0, h * 0.72, gl * 0.16, darkMetalMat);
      addBox(gSub, gw * 0.88, 0.24, 0.28, 0, h * 0.92, gl * 0.36, primaryMat);
      group.add(gSub);
      break;
    }

    case 'other':
    default: {
      // Clean stepped architectural massing plinth for unlisted detected objects
      addBox(group, w * 0.92, 0.08, d * 0.92, 0, 0.04, 0, darkMetalMat);
      addBox(group, w, Math.max(0.08, h - 0.12), d, 0, 0.08 + Math.max(0.08, h - 0.12) * 0.5, 0, primaryMat);
      addBox(group, w * 0.94, 0.04, d * 0.94, 0, h - 0.02, 0, metalMat);
      break;
    }
    }
  } catch (err) {
    console.warn(`[furnitureFactory] Fallback mesh for ${obj.id} (${obj.category}):`, err);
    addBox(group, w, Math.max(0.1, h), d, 0, Math.max(0.1, h) * 0.5, 0, primaryMat);
  }

  // Contact shadow disc under grounded furniture (skip rugs, doors, windows, pools, fences, overhead beams)
  if (
    obj.category !== 'rug' &&
    obj.category !== 'window' &&
    obj.category !== 'door' &&
    obj.category !== 'garage_door' &&
    obj.category !== 'pool' &&
    obj.category !== 'fence' &&
    obj.category !== 'beam'
  ) {
    const shMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: theme === 'blueprint' ? 0.25 : 0.42,
    });
    const shMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.24, d * 1.24),
      shMat
    );
    shMesh.rotation.x = -Math.PI * 0.5;
    shMesh.position.y = 0.015;
    group.add(shMesh);
  }

  // Clean architectural selection bounding wireframe
  if (selected) {
    const selH = obj.category === 'window' ? h * Math.min(1, wallHeightScale) + 0.1 : h + 0.08;
    const selY = obj.category === 'window' ? Math.min(0.88, 0.88 * wallHeightScale) + selH * 0.5 - 0.05 : selH * 0.5;
    const wireGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.1, selH, d + 0.1));
    const wireMat = new THREE.LineBasicMaterial({
      color: theme === 'blueprint' ? 0x60a5fa : 0x1d4ed8,
    });
    const wire = new THREE.LineSegments(wireGeo, wireMat);
    wire.position.y = selY;
    group.add(wire);

    const ringGeo = new THREE.PlaneGeometry(w + 0.18, d + 0.18);
    const ringMat = new THREE.MeshBasicMaterial({
      color: theme === 'blueprint' ? 0x3b82f6 : 0x1d4ed8,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.022;
    group.add(ring);
  }

  return group;
}
