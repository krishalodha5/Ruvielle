import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Compass, Layers, RotateCcw } from 'lucide-react';
import {
  computeWallGeometry,
  planSizeToMeters,
  planToWorld,
} from '../lib/geometryMath';
import {
  normalizeAiObjectAxes,
  type FloorPlanLayout,
  type RoomType,
} from '../lib/layoutSchema';
import { buildFurnitureGroup, type VisualTheme } from '../scene/furnitureFactory';
import { createProceduralTexturePack, type ProceduralTexturePack } from '../scene/textures';

export type WallMode = 'full' | 'cutaway' | 'plan';
export type CameraPreset = 'iso' | 'top' | 'eye';

interface Scene3DViewportProps {
  layout: FloorPlanLayout;
  selectedObjectId: string | null;
  onSelectObject: (id: string | null) => void;
  focusTrigger?: number;
}

const WALL_HEIGHT_SCALE: Record<WallMode, number> = {
  full: 1.0,
  cutaway: 0.52,
  plan: 0.14,
};

const THEME_PALETTE: Record<
  VisualTheme,
  {
    bg: number;
    fog: number;
    wall: number;
    wallCap: number;
    slab: number;
    gridMajor: number;
    gridMinor: number;
    hemiSky: number;
    hemiGround: number;
    keyColor: number;
    rimColor: number;
    exposure: number;
  }
> = {
  daylight: {
    bg: 0xdce2e8,
    fog: 0xdce2e8,
    wall: 0xf1efe9,
    wallCap: 0x3b4452,
    slab: 0x8e98a6,
    gridMajor: 0xb5bfcb,
    gridMinor: 0xcfd6df,
    hemiSky: 0xdbeafe,
    hemiGround: 0xa6947c,
    keyColor: 0xffeacc,
    rimColor: 0xc7dff7,
    exposure: 0.94,
  },
  minimal: {
    bg: 0xe6e9ee,
    fog: 0xe6e9ee,
    wall: 0xf7f8fa,
    wallCap: 0x5c6675,
    slab: 0xa9b2bd,
    gridMajor: 0xc4cbd4,
    gridMinor: 0xd9dee5,
    hemiSky: 0xf1f5f9,
    hemiGround: 0xb8bec6,
    keyColor: 0xffffff,
    rimColor: 0xdce4ee,
    exposure: 0.94,
  },
  blueprint: {
    bg: 0x0f172a,
    fog: 0x0f172a,
    wall: 0x1e3a5f,
    wallCap: 0x60a5fa,
    slab: 0x14223a,
    gridMajor: 0x2a4a75,
    gridMinor: 0x192d4a,
    hemiSky: 0x60a5fa,
    hemiGround: 0x0f172a,
    keyColor: 0xe0f2fe,
    rimColor: 0x38bdf8,
    exposure: 1.15,
  },
};

function disposeObjectTree(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh | THREE.LineSegments;
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => materials.add(m));
      } else {
        materials.add(mesh.material);
      }
    }
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

function getRoomFloorStyle(type: RoomType, theme: VisualTheme, textures: ProceduralTexturePack): THREE.MeshStandardMaterial {
  if (theme === 'minimal') {
    const color =
      type === 'garden' || type === 'exterior'
        ? 0xdce3d8
        : type === 'garage' || type === 'driveway'
          ? 0xcfd4da
          : type === 'terrace' || type === 'pool_deck'
            ? 0xd9dde2
            : 0xebedf0;
    return new THREE.MeshStandardMaterial({
      color,
      roughness: 0.78,
      metalness: 0,
    });
  }
  if (theme === 'blueprint') {
    const color =
      type === 'garden' || type === 'exterior'
        ? 0x132b38
        : type === 'bathroom' || type === 'kitchen' || type === 'laundry'
          ? 0x1b3252
          : type === 'garage' || type === 'driveway'
            ? 0x182b46
            : 0x162944;
    return new THREE.MeshStandardMaterial({
      color,
      roughness: 0.72,
      metalness: 0.12,
    });
  }
  if (type === 'kitchen' || type === 'bathroom' || type === 'laundry') {
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.tileColor,
      bumpMap: textures.tileBump,
      bumpScale: 0.015,
      roughness: 0.42,
      metalness: 0.02,
    });
  }
  if (type === 'garage' || type === 'driveway') {
    return new THREE.MeshStandardMaterial({
      color: type === 'driveway' ? 0xb7bec6 : 0xcdd2d8,
      map: textures.stoneColor,
      roughness: 0.88,
      metalness: 0.02,
    });
  }
  if (type === 'garden' || type === 'exterior') {
    return new THREE.MeshStandardMaterial({
      color: type === 'garden' ? 0x8fad7b : 0x9eb28e,
      roughness: 0.94,
      metalness: 0,
    });
  }
  if (type === 'terrace' || type === 'storage' || type === 'pool_deck' || type === 'industrial') {
    return new THREE.MeshStandardMaterial({
      color: type === 'pool_deck' ? 0xebe2d5 : type === 'industrial' ? 0xc6ccd3 : 0xffffff,
      map: textures.stoneColor,
      roughness: type === 'industrial' ? 0.78 : 0.84,
      metalness: type === 'industrial' ? 0.05 : 0,
    });
  }
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.oakColor,
    bumpMap: textures.oakBump,
    bumpScale: 0.015,
    roughness: 0.62,
    metalness: 0.02,
  });
}

export function Scene3DViewport({
  layout,
  selectedObjectId,
  onSelectObject,
  focusTrigger = 0,
}: Scene3DViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [wallMode, setWallMode] = useState<WallMode>('cutaway');
  const [theme, setTheme] = useState<VisualTheme>('daylight');
  const [explode, setExplode] = useState<number>(0);
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');
  const [webglLost, setWebglLost] = useState<boolean>(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const lastLayoutIdRef = useRef<string>(layout.id);

  const onSelectObjectRef = useRef(onSelectObject);
  onSelectObjectRef.current = onSelectObject;

  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const explodeTargetRef = useRef(explode);
  explodeTargetRef.current = explode;

  const sceneApiRef = useRef<{
    rebuildScene: (
      nextLayout: FloorPlanLayout,
      nextSelectedId: string | null,
      nextWallMode: WallMode,
      nextTheme: VisualTheme
    ) => void;
    flyToPreset: (preset: CameraPreset) => void;
    focusOnObject: (objId: string) => void;
    requestRender: () => void;
  } | null>(null);

  // Keyboard shortcut: H collapses/expands the bottom control dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key.toLowerCase() === 'h') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Initialize Three.js WebGLRenderer, scene, lighting, and controls once.
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch (err) {
      console.error('[Scene3DViewport] Failed to initialize WebGL:', err);
      setRenderError('3D graphics could not be initialized on this device.');
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = THEME_PALETTE.daylight.exposure;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute('data-testid', 'layout-3d-canvas');
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(THEME_PALETTE.daylight.bg);
    scene.fog = new THREE.Fog(THEME_PALETTE.daylight.fog, 32, 110);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.52;
    pmremGenerator.dispose();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 260);
    camera.position.set(11.5, 11.2, 13.0);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 2.8;
    controls.maxDistance = 120;
    controls.target.set(0, 0.8, 0);
    controls.update();

    // 3-point warm/cool architectural lighting rig
    const hemiLight = new THREE.HemisphereLight(
      THEME_PALETTE.daylight.hemiSky,
      THEME_PALETTE.daylight.hemiGround,
      0.56
    );
    hemiLight.position.set(0, 24, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(THEME_PALETTE.daylight.keyColor, 1.42);
    keyLight.position.set(13, 19, 10);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 48;
    const frustum = 14;
    keyLight.shadow.camera.left = -frustum;
    keyLight.shadow.camera.right = frustum;
    keyLight.shadow.camera.top = frustum;
    keyLight.shadow.camera.bottom = -frustum;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(THEME_PALETTE.daylight.rimColor, 0.42);
    rimLight.position.set(-14, 10, -12);
    scene.add(rimLight);

    const textures = createProceduralTexturePack(renderer.capabilities.getMaxAnisotropy());

    // Scene layer groups for smooth exploded-view separation
    const gridGroup = new THREE.Group();
    const slabGroup = new THREE.Group();
    const roomsGroup = new THREE.Group();
    const wallsGroup = new THREE.Group();
    const furnitureGroup = new THREE.Group();
    scene.add(gridGroup, slabGroup, roomsGroup, wallsGroup, furnitureGroup);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let explodeCurrent = 0;
    let lastTime = performance.now();
    let camTransition: {
      active: boolean;
      pos: THREE.Vector3;
      target: THREE.Vector3;
    } = {
      active: false,
      pos: camera.position.clone(),
      target: controls.target.clone(),
    };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const _v = new THREE.Vector3();

    const applyExplodeOffset = (val: number) => {
      roomsGroup.position.y = val * 0.45;
      wallsGroup.position.y = val * 1.15;
      furnitureGroup.position.y = val * 2.15;
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      let attempts = 0;
      const poll = () => {
        attempts += 1;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED && attempts < 24) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 50);
        }
      };
      frameId = window.setTimeout(poll, 8);
    };

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        let needsMore = false;

        try {
          // Smooth camera preset transition
          if (camTransition.active) {
            if (isSoftwareGl) {
              camera.position.copy(camTransition.pos);
              controls.target.copy(camTransition.target);
              camTransition.active = false;
            } else {
              const lambda = 7.5;
              camera.position.x = THREE.MathUtils.damp(camera.position.x, camTransition.pos.x, lambda, dt);
              camera.position.y = THREE.MathUtils.damp(camera.position.y, camTransition.pos.y, lambda, dt);
              camera.position.z = THREE.MathUtils.damp(camera.position.z, camTransition.pos.z, lambda, dt);
              controls.target.x = THREE.MathUtils.damp(controls.target.x, camTransition.target.x, lambda, dt);
              controls.target.y = THREE.MathUtils.damp(controls.target.y, camTransition.target.y, lambda, dt);
              controls.target.z = THREE.MathUtils.damp(controls.target.z, camTransition.target.z, lambda, dt);
              if (
                camera.position.distanceTo(camTransition.pos) < 0.03 &&
                controls.target.distanceTo(camTransition.target) < 0.03
              ) {
                camera.position.copy(camTransition.pos);
                controls.target.copy(camTransition.target);
                camTransition.active = false;
              } else {
                needsMore = true;
              }
            }
          }

          // Smooth exploded-view transition
          const expTarget = explodeTargetRef.current;
          if (Math.abs(explodeCurrent - expTarget) > 0.004) {
            explodeCurrent = isSoftwareGl
              ? expTarget
              : THREE.MathUtils.damp(explodeCurrent, expTarget, 9, dt);
            applyExplodeOffset(explodeCurrent);
            if (Math.abs(explodeCurrent - expTarget) > 0.004) {
              needsMore = true;
            }
          }

          controls.update();
          renderer.render(scene, camera);
        } catch (err) {
          console.error('[Scene3DViewport] Render failed:', err);
          renderBusy = false;
          return;
        }

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMore) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    controls.addEventListener('start', () => {
      camTransition.active = false;
    });
    controls.addEventListener('change', requestRender);

    const rebuildScene = (
      nextLayout: FloorPlanLayout,
      nextSelectedId: string | null,
      nextWallMode: WallMode,
      nextTheme: VisualTheme
    ) => {
      const pal = THEME_PALETTE[nextTheme];
      const maxDim = Math.max(6, nextLayout.floorWidthM, nextLayout.floorDepthM);
      scene.background = new THREE.Color(pal.bg);
      scene.fog = new THREE.Fog(pal.fog, Math.max(30, maxDim * 2.2), Math.max(95, maxDim * 5.2));
      camera.far = Math.max(220, maxDim * 6.5);
      camera.updateProjectionMatrix();
      controls.maxDistance = Math.max(48, maxDim * 3.2);
      renderer.toneMappingExposure = pal.exposure;
      hemiLight.color.setHex(pal.hemiSky);
      hemiLight.groundColor.setHex(pal.hemiGround);
      keyLight.color.setHex(pal.keyColor);
      rimLight.color.setHex(pal.rimColor);

      const frust = maxDim * 0.9;
      keyLight.shadow.camera.left = -frust;
      keyLight.shadow.camera.right = frust;
      keyLight.shadow.camera.top = frust;
      keyLight.shadow.camera.bottom = -frust;
      keyLight.shadow.camera.far = Math.max(55, maxDim * 3.0);
      keyLight.shadow.camera.updateProjectionMatrix();

      [gridGroup, slabGroup, roomsGroup, wallsGroup, furnitureGroup].forEach((grp) => {
        disposeObjectTree(grp);
        grp.clear();
      });

      // Drafting grid backdrop
      const gridSize = Math.ceil(maxDim * 2.4);
      const grid = new THREE.GridHelper(gridSize, gridSize, pal.gridMajor, pal.gridMinor);
      grid.position.y = -0.18;
      gridGroup.add(grid);

      // Architectural base plinth slab
      const slabGeo = new THREE.BoxGeometry(
        nextLayout.floorWidthM + 0.35,
        0.18,
        nextLayout.floorDepthM + 0.35
      );
      const slabMat = new THREE.MeshStandardMaterial({
        color: pal.slab,
        roughness: 0.82,
        metalness: 0.04,
      });
      const slab = new THREE.Mesh(slabGeo, slabMat);
      slab.position.set(0, -0.09, 0);
      slab.receiveShadow = true;
      slabGroup.add(slab);

      // Subtle plinth edge line in blueprint mode
      if (nextTheme === 'blueprint') {
        const edge = new THREE.LineSegments(
          new THREE.EdgesGeometry(slabGeo),
          new THREE.LineBasicMaterial({ color: 0x3b82f6 })
        );
        edge.position.copy(slab.position);
        slabGroup.add(edge);
      }

      // Room floor finish slabs (staggered slightly above plinth to avoid z-fighting)
      nextLayout.rooms.forEach((room) => {
        const size = planSizeToMeters(
          room.width,
          room.depth,
          nextLayout.floorWidthM,
          nextLayout.floorDepthM
        );
        const center = planToWorld(
          room.x + room.width * 0.5,
          room.y + room.depth * 0.5,
          nextLayout.floorWidthM,
          nextLayout.floorDepthM
        );
        const rGeo = new THREE.BoxGeometry(Math.max(0.1, size.width - 0.02), 0.024, Math.max(0.1, size.depth - 0.02));
        const rMat = getRoomFloorStyle(room.type, nextTheme, textures);
        const rMesh = new THREE.Mesh(rGeo, rMat);
        rMesh.position.set(center.x, 0.008, center.z);
        rMesh.receiveShadow = true;
        roomsGroup.add(rMesh);
      });

      // Architectural walls with top cap trim
      const heightScale = WALL_HEIGHT_SCALE[nextWallMode];
      const wallMat = new THREE.MeshStandardMaterial({
        color: pal.wall,
        bumpMap: nextTheme === 'daylight' ? textures.plasterBump : null,
        bumpScale: 0.008,
        roughness: 0.88,
        metalness: nextTheme === 'blueprint' ? 0.12 : 0.0,
      });
      const capMat = new THREE.MeshStandardMaterial({
        color: pal.wallCap,
        roughness: 0.65,
        metalness: nextTheme === 'blueprint' ? 0.35 : 0.05,
      });
      const baseboardMat = new THREE.MeshStandardMaterial({
        color: nextTheme === 'blueprint' ? 0x3b82f6 : 0xb8b2a8,
        roughness: 0.6,
        metalness: 0.05,
      });

      nextLayout.walls.forEach((wall) => {
        const g = computeWallGeometry(wall, nextLayout.floorWidthM, nextLayout.floorDepthM);
        if (g.length < 0.05) return;
        const h = Math.max(0.28, g.height * heightScale);

        const wallMesh = new THREE.Mesh(
          new THREE.BoxGeometry(g.length + g.thickness * 0.9, h, g.thickness),
          wallMat
        );
        wallMesh.position.set(g.centerX, h * 0.5, g.centerZ);
        wallMesh.rotation.y = g.angleRad;
        wallMesh.castShadow = true;
        wallMesh.receiveShadow = true;
        wallsGroup.add(wallMesh);

        // Clean architectural cutaway cap trim
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(g.length + g.thickness * 0.94, 0.045, g.thickness + 0.02),
          capMat
        );
        cap.position.set(g.centerX, h + 0.01, g.centerZ);
        cap.rotation.y = g.angleRad;
        cap.receiveShadow = true;
        wallsGroup.add(cap);

        // Subtle recessed baseboard molding
        if (nextWallMode !== 'plan') {
          const base = new THREE.Mesh(
            new THREE.BoxGeometry(g.length + g.thickness * 0.92, 0.09, g.thickness + 0.028),
            baseboardMat
          );
          base.position.set(g.centerX, 0.045, g.centerZ);
          base.rotation.y = g.angleRad;
          wallsGroup.add(base);
        }
      });

      // Composite 3D furniture, fixtures, doors, windows, vehicles, and beams
      nextLayout.objects.forEach((obj) => {
        if (obj.visible === false) return;
        try {
          const pos = planToWorld(obj.x, obj.y, nextLayout.floorWidthM, nextLayout.floorDepthM);
          const safeRotation = Number.isFinite(obj.rotation) ? obj.rotation : 0;
          const aligned =
            obj.source === 'vision-ai'
              ? normalizeAiObjectAxes(obj.category, obj.width, obj.depth, safeRotation)
              : { width: obj.width, depth: obj.depth };
          const size = planSizeToMeters(
            aligned.width,
            aligned.depth,
            nextLayout.floorWidthM,
            nextLayout.floorDepthM
          );
          const isSelected = obj.id === nextSelectedId;
          const objGroup = buildFurnitureGroup({
            obj,
            widthM: size.width,
            depthM: size.depth,
            heightM: obj.height,
            theme: nextTheme,
            isSoftwareGl,
            textures,
            selected: isSelected,
            wallHeightScale: heightScale,
            wallHeightM: nextLayout.wallHeightM,
          });
          objGroup.position.set(pos.x, 0.02, pos.z);
          objGroup.rotation.y = -(safeRotation * Math.PI) / 180;
          furnitureGroup.add(objGroup);
        } catch (err) {
          console.warn(`[Scene3DViewport] Skipped malformed object ${obj.id}:`, err);
        }
      });

      applyExplodeOffset(explodeCurrent);
      setRenderError(null);
      requestRender();
    };

    const flyToPreset = (preset: CameraPreset) => {
      const l = layoutRef.current;
      const span = Math.max(l.floorWidthM, l.floorDepthM);
      if (preset === 'top') {
        camTransition = {
          active: true,
          pos: new THREE.Vector3(0, span * 1.48, 0.01),
          target: new THREE.Vector3(0, 0, 0),
        };
      } else if (preset === 'eye') {
        camTransition = {
          active: true,
          pos: new THREE.Vector3(span * 0.56, 2.2, span * 0.52),
          target: new THREE.Vector3(-span * 0.08, 0.9, -span * 0.08),
        };
      } else {
        camTransition = {
          active: true,
          pos: new THREE.Vector3(span * 0.98, span * 0.96, span * 1.16),
          target: new THREE.Vector3(0, -0.35, 0.2),
        };
      }
      requestRender();
    };

    const focusOnObject = (objId: string) => {
      const l = layoutRef.current;
      const found = l.objects.find((o) => o.id === objId);
      if (!found) return;
      const pos = planToWorld(found.x, found.y, l.floorWidthM, l.floorDepthM);
      _v.set(pos.x, Math.max(0.4, found.height * 0.45), pos.z);
      camTransition = {
        active: true,
        pos: new THREE.Vector3(pos.x + 3.8, 4.2, pos.z + 4.4),
        target: _v.clone(),
      };
      requestRender();
    };

    sceneApiRef.current = {
      rebuildScene,
      flyToPreset,
      focusOnObject,
      requestRender,
    };

    // Initial build & pre-warm
    rebuildScene(layoutRef.current, null, 'cutaway', 'daylight');
    flyToPreset('iso');
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    // Click-to-select raycasting (ignores drags)
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(furnitureGroup.children, true);
      if (hits.length > 0) {
        let node: THREE.Object3D | null = hits[0].object;
        while (node && !node.userData?.objectId) {
          node = node.parent;
        }
        if (node?.userData?.objectId) {
          onSelectObjectRef.current(String(node.userData.objectId));
          return;
        }
      }
      onSelectObjectRef.current(null);
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver keeps viewport razor sharp inside split or resized panes
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      [gridGroup, slabGroup, roomsGroup, wallsGroup, furnitureGroup].forEach((grp) => {
        disposeObjectTree(grp);
      });
      textures.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
  }, []);

  // Rebuild 3D geometry whenever layout, selection, wall mode, or finish changes
  useEffect(() => {
    try {
      sceneApiRef.current?.rebuildScene(layout, selectedObjectId, wallMode, theme);
      if (lastLayoutIdRef.current !== layout.id) {
        lastLayoutIdRef.current = layout.id;
        setCameraPreset('iso');
        sceneApiRef.current?.flyToPreset('iso');
      }
    } catch (err) {
      console.error('[Scene3DViewport] Scene rebuild error:', err);
      setRenderError('Some geometry in this drawing could not be rendered in 3D.');
    }
  }, [layout, selectedObjectId, wallMode, theme]);

  // Trigger smooth exploded-view transition
  useEffect(() => {
    sceneApiRef.current?.requestRender();
  }, [explode]);

  // Focus camera when requested from Schedule / 2D view
  useEffect(() => {
    if (focusTrigger > 0 && selectedObjectId) {
      sceneApiRef.current?.focusOnObject(selectedObjectId);
    }
  }, [focusTrigger, selectedObjectId]);

  const handlePreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    sceneApiRef.current?.flyToPreset(preset);
  };

  const isDark = theme === 'blueprint';

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none ${
        isDark ? 'bg-[#0F172A]' : 'bg-[#E9ECEF]'
      }`}
    >
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Quiet top-left viewport label */}
      <div
        className={`pointer-events-none absolute top-3 left-3 z-10 px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-2 ${
          isDark
            ? 'bg-[#162238]/95 border-[#2A4A75] text-slate-100'
            : 'bg-white/95 border-[#DCE1E8] text-[#14181F]'
        }`}
      >
        <Compass className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
        <span className="whitespace-nowrap">3D Layout</span>
        <span aria-hidden="true" className={isDark ? 'text-slate-500' : 'text-slate-300'}>
          ·
        </span>
        <span className={`font-mono tabular-nums whitespace-nowrap ${isDark ? 'text-slate-300' : 'text-[#5A6475]'}`}>
          {layout.floorWidthM.toFixed(1)}m × {layout.floorDepthM.toFixed(1)}m
        </span>
      </div>

      {/* WebGL context loss or rebuild error fallback */}
      {(webglLost || renderError) && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#E9ECEF] p-6 text-center">
          <div className="max-w-sm space-y-3 bg-white border border-[#DCE1E8] rounded-xl px-6 py-5 shadow-xs">
            <p className="text-sm font-semibold text-[#14181F]">
              {webglLost ? '3D viewport paused' : 'Could not render 3D view'}
            </p>
            <p className="text-xs text-[#5A6475]">
              {webglLost
                ? 'The graphics context was interrupted. Click below to restore the interactive 3D model.'
                : renderError}
            </p>
            <button
              type="button"
              onClick={() => {
                setWebglLost(false);
                setRenderError(null);
                try {
                  sceneApiRef.current?.rebuildScene(layout, selectedObjectId, wallMode, theme);
                  sceneApiRef.current?.flyToPreset('iso');
                } catch (err) {
                  console.error('[Scene3DViewport] Recovery failed:', err);
                }
              }}
              className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
            >
              Retry 3D View
            </button>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (no backdrop-blur over WebGL) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center max-w-[94%]">
        <button
          type="button"
          onClick={() => setDockOpen((prev) => !prev)}
          aria-expanded={dockOpen}
          className={`mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isDark
              ? 'bg-[#162238]/95 border-[#2A4A75] text-slate-200 hover:bg-[#1E2F4D]'
              : 'bg-white/95 border-[#DCE1E8] text-[#475569] hover:text-[#14181F]'
          }`}
        >
          {dockOpen ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              Hide Controls
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              Show Controls
            </>
          )}
        </button>

        {dockOpen && (
          <div
            role="toolbar"
            aria-label="3D viewport controls"
            className={`flex flex-nowrap items-center gap-2.5 px-3 py-1.5 rounded-xl border shadow-sm overflow-x-auto max-w-full ${
              isDark
                ? 'bg-[#162238]/95 border-[#2A4A75] text-slate-100'
                : 'bg-white/95 border-[#DCE1E8] text-[#14181F]'
            }`}
          >
            {/* Camera Presets */}
            <div className="flex items-center gap-0.5 shrink-0">
              {(['iso', 'top', 'eye'] as CameraPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handlePreset(preset)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cameraPreset === preset
                      ? 'bg-[#1D4ED8] text-white'
                      : isDark
                        ? 'text-slate-300 hover:bg-white/10'
                        : 'text-[#475569] hover:bg-[#EBEEF2]'
                  }`}
                >
                  {preset === 'iso' ? 'Iso' : preset === 'top' ? 'Top' : 'Eye'}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setExplode(0);
                  handlePreset('iso');
                }}
                aria-label="Reset camera view"
                title="Reset view"
                className={`p-1 rounded-md transition-colors shrink-0 cursor-pointer ${
                  isDark
                    ? 'text-slate-300 hover:bg-white/10'
                    : 'text-[#5A6475] hover:bg-[#EBEEF2]'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className={`h-4 w-px shrink-0 ${isDark ? 'bg-[#2A4A75]' : 'bg-[#DCE1E8]'}`} />

            {/* Wall Cutaway Mode */}
            <div className="flex items-center gap-0.5 shrink-0">
              {(['full', 'cutaway', 'plan'] as WallMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setWallMode(mode)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    wallMode === mode
                      ? isDark
                        ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                        : 'bg-[#EBEEF2] text-[#14181F] font-semibold'
                      : isDark
                        ? 'text-slate-300 hover:bg-white/10'
                        : 'text-[#5A6475] hover:bg-[#EBEEF2]'
                  }`}
                >
                  {mode === 'full' ? 'Full' : mode === 'cutaway' ? 'Cutaway' : 'Plan'}
                </button>
              ))}
            </div>

            <div className={`h-4 w-px shrink-0 ${isDark ? 'bg-[#2A4A75]' : 'bg-[#DCE1E8]'}`} />

            {/* Exploded Layer Slider */}
            <label className="flex items-center gap-1.5 text-[11px] whitespace-nowrap shrink-0">
              <Layers className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
              <span className={isDark ? 'text-slate-300' : 'text-[#5A6475]'}>Explode</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={explode}
                onChange={(e) => setExplode(Number(e.target.value))}
                aria-label="Exploded view separation"
                className="draft-slider w-16"
              />
            </label>

            <div className={`h-4 w-px shrink-0 ${isDark ? 'bg-[#2A4A75]' : 'bg-[#DCE1E8]'}`} />

            {/* Finish Theme */}
            <div className="flex items-center gap-0.5 shrink-0">
              {(['daylight', 'minimal', 'blueprint'] as VisualTheme[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    theme === t
                      ? isDark
                        ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                        : 'bg-[#14181F] text-white'
                      : isDark
                        ? 'text-slate-300 hover:bg-white/10'
                        : 'text-[#5A6475] hover:bg-[#EBEEF2]'
                  }`}
                >
                  {t === 'daylight' ? 'Daylight' : t === 'minimal' ? 'White' : 'Blueprint'}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
