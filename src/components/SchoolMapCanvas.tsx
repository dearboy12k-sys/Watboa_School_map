import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MAP_LOCATIONS, MapLocation, OVERVIEW_CAMERA } from '../school/mapData';
import { buildSchoolScene } from '../school/sceneBuilder';

interface SchoolMapCanvasProps {
  selectedId: string | null;
  onSelectLocation: (id: string) => void;
  timeOfDay: number; // 0 .. 24
  showLabels: boolean;
  resetSignal: number;
}

// Pre-allocated math helpers outside render loop (zero GC)
const _projVec = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();
const _skyDay = new THREE.Color(0x7dd3fc);
const _skyDawn = new THREE.Color(0xfdba74);
const _skySunset = new THREE.Color(0xfb7185);
const _skyNight = new THREE.Color(0x0f172a);
const _skyCurrent = new THREE.Color();

const _sunDay = new THREE.Color(0xfffbeb);
const _sunWarm = new THREE.Color(0xfb923c);
const _moonColor = new THREE.Color(0x93c5fd);
const _lightColor = new THREE.Color();

const _hemiSkyDay = new THREE.Color(0xbae6fd);
const _hemiSkyNight = new THREE.Color(0x1e293b);
const _hemiGroundDay = new THREE.Color(0x65a30d);
const _hemiGroundNight = new THREE.Color(0x0f172a);
const _hemiSkyCurr = new THREE.Color();
const _hemiGroundCurr = new THREE.Color();

function computeDayNightState(hour: number) {
  // Normalize 0..24
  const h = ((hour % 24) + 24) % 24;

  // Night factor: 0 during day (7:30..16:30), 1 during night (19:30..5:00)
  let nightFactor = 0;
  if (h >= 19.5 || h <= 5.0) {
    nightFactor = 1;
  } else if (h > 16.5 && h < 19.5) {
    nightFactor = THREE.MathUtils.smoothstep(h, 16.5, 19.5);
  } else if (h > 5.0 && h < 7.5) {
    nightFactor = 1 - THREE.MathUtils.smoothstep(h, 5.0, 7.5);
  }

  // Sky color interpolation
  if (h >= 8.0 && h <= 16.0) {
    _skyCurrent.copy(_skyDay);
  } else if (h > 16.0 && h <= 18.2) {
    const t = (h - 16.0) / 2.2;
    _skyCurrent.copy(_skyDay).lerp(_skySunset, t);
  } else if (h > 18.2 && h <= 20.0) {
    const t = (h - 18.2) / 1.8;
    _skyCurrent.copy(_skySunset).lerp(_skyNight, t);
  } else if (h >= 5.0 && h < 6.5) {
    const t = (h - 5.0) / 1.5;
    _skyCurrent.copy(_skyNight).lerp(_skyDawn, t);
  } else if (h >= 6.5 && h < 8.0) {
    const t = (h - 6.5) / 1.5;
    _skyCurrent.copy(_skyDawn).lerp(_skyDay, t);
  } else {
    _skyCurrent.copy(_skyNight);
  }

  // Sun angle across sky (6:00 sunrise east -> 12:00 zenith -> 18:00 sunset west)
  const sunAngle = ((h - 6) / 12) * Math.PI;
  const isDaySun = h >= 5.5 && h <= 18.5;

  return { h, nightFactor, sunAngle, isDaySun };
}

export const SchoolMapCanvas: React.FC<SchoolMapCanvasProps> = ({
  selectedId,
  onSelectLocation,
  timeOfDay,
  showLabels,
  resetSignal,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const selectedIdRef = useRef<string | null>(selectedId);
  const timeOfDayRef = useRef<number>(timeOfDay);
  const showLabelsRef = useRef<boolean>(showLabels);
  const onSelectRef = useRef(onSelectLocation);
  const flyToRef = useRef<(pos: [number, number, number], target: [number, number, number]) => void>(() => {});

  selectedIdRef.current = selectedId;
  timeOfDayRef.current = timeOfDay;
  showLabelsRef.current = showLabels;
  onSelectRef.current = onSelectLocation;

  // Trigger camera glide when selectedId changes
  useEffect(() => {
    if (!selectedId) return;
    const loc = MAP_LOCATIONS.find((l) => l.id === selectedId);
    if (loc) {
      flyToRef.current(loc.cameraPos, loc.targetPos);
    }
  }, [selectedId]);

  // Trigger overview reset
  useEffect(() => {
    if (resetSignal > 0) {
      flyToRef.current(OVERVIEW_CAMERA.position, OVERVIEW_CAMERA.target);
    }
  }, [resetSignal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x7dd3fc);
    const fog = new THREE.FogExp2(0x7dd3fc, 0.0026);
    scene.fog = fog;

    // Mandatory studio environment map for PBR reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.55;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.5, 650);
    camera.position.set(...OVERVIEW_CAMERA.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...OVERVIEW_CAMERA.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.screenSpacePanning = false;
    controls.minDistance = 14;
    controls.maxDistance = 195;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.rotateSpeed = 0.78;
    controls.zoomSpeed = 0.95;
    controls.panSpeed = 0.85;
    controls.update();

    // Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x65a30d, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.85);
    keyLight.position.set(60, 88, 55);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 260;
    const d = 105;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.03;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.45);
    fillLight.position.set(-70, 45, -50);
    scene.add(fillLight);

    // Build entire Low-Poly school scene
    const built = buildSchoolScene(renderer.capabilities.getMaxAnisotropy(), isSoftwareGl);
    scene.add(built.root);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Camera transition state
    let isTransitioning = false;
    flyToRef.current = (pos, target) => {
      _camGoal.set(pos[0], pos[1], pos[2]);
      _targetGoal.set(target[0], target[1], target[2]);
      isTransitioning = true;
    };

    const onControlStart = () => {
      isTransitioning = false;
    };
    controls.addEventListener('start', onControlStart);

    // Raycasting for clicking directly on 3D buildings (distinguish click vs drag)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Was a camera drag, not a click

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(built.clickableMeshes, false);
      if (hits.length > 0) {
        const locId = hits[0].object.userData?.locationId as string | undefined;
        if (locId) {
          onSelectRef.current(locId);
        }
      }
    };

    // Hover cursor feedback (throttled)
    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 70) return;
      lastHoverCheck = now;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(built.clickableMeshes, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    // Context loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Resize handling
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation loop + Software WebGL afterDraw pacing
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const updateFloatingLabels = (w: number, h: number) => {
      const visible = showLabelsRef.current;
      const activeId = selectedIdRef.current;

      for (let i = 0; i < MAP_LOCATIONS.length; i++) {
        const loc: MapLocation = MAP_LOCATIONS[i];
        const el = labelRefs.current[loc.id];
        if (!el) continue;

        if (!visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        _projVec.set(loc.labelPos[0], loc.labelPos[1], loc.labelPos[2]);
        const dist = camera.position.distanceTo(_projVec);
        _projVec.project(camera);

        // Hide if behind camera
        if (_projVec.z > 1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        const sx = ((_projVec.x + 1) * 0.5) * w;
        const sy = ((-_projVec.y + 1) * 0.5) * h;

        // Subtle scale & fade by distance, keep active label prominent
        const isSelected = activeId === loc.id;
        const scale = isSelected ? 1.06 : THREE.MathUtils.clamp(1.12 - dist / 260, 0.78, 1.0);
        const opacity = sx < -80 || sx > w + 80 || sy < -40 || sy > h + 40 ? 0 : 1;

        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
        el.style.opacity = String(opacity);
        el.style.pointerEvents = opacity > 0 ? 'auto' : 'none';
        el.style.zIndex = isSelected ? '30' : '15';
      }
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.elapsedTime;

      // 1. Smooth Camera Flight Damping
      if (isTransitioning) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 4.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 4.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 4.5, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetGoal.x, 5.2, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetGoal.y, 5.2, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetGoal.z, 5.2, delta);

        if (
          camera.position.distanceTo(_camGoal) < 0.12 &&
          controls.target.distanceTo(_targetGoal) < 0.12
        ) {
          isTransitioning = false;
        }
      }
      controls.update();

      // 2. Day/Night Environment & Building/Street Illumination
      const { h: curHour, nightFactor, sunAngle, isDaySun } = computeDayNightState(timeOfDayRef.current);

      scene.background = _skyCurrent;
      fog.color.copy(_skyCurrent);
      fog.density = THREE.MathUtils.lerp(0.0022, 0.0034, nightFactor);

      scene.environmentIntensity = THREE.MathUtils.lerp(0.58, 0.16, nightFactor);

      // Move sun/key light smoothly across sky
      if (isDaySun) {
        const sunX = Math.cos(sunAngle) * -105;
        const sunY = Math.max(16, Math.sin(sunAngle) * 115);
        keyLight.position.set(sunX, sunY, 55);
        built.sunMesh.position.set(sunX * 1.4, sunY * 1.3, -65);
        built.sunMesh.visible = true;
        built.moonMesh.visible = false;

        const warmth = THREE.MathUtils.clamp(1 - Math.sin(sunAngle), 0, 1);
        _lightColor.copy(_sunDay).lerp(_sunWarm, warmth * 0.85);
        keyLight.color.copy(_lightColor);
        keyLight.intensity = THREE.MathUtils.lerp(1.95, 0.35, nightFactor);
      } else {
        keyLight.position.set(-55, 80, -45);
        keyLight.color.copy(_moonColor);
        keyLight.intensity = 0.55;
        built.sunMesh.visible = false;
        built.moonMesh.visible = true;
      }

      _hemiSkyCurr.copy(_hemiSkyDay).lerp(_hemiSkyNight, nightFactor);
      _hemiGroundCurr.copy(_hemiGroundDay).lerp(_hemiGroundNight, nightFactor);
      hemiLight.color.copy(_hemiSkyCurr);
      hemiLight.groundColor.copy(_hemiGroundCurr);
      hemiLight.intensity = THREE.MathUtils.lerp(0.85, 0.32, nightFactor);
      fillLight.intensity = THREE.MathUtils.lerp(0.45, 0.18, nightFactor);

      // Stars fade in at night
      (built.starsGroup.material as THREE.PointsMaterial).opacity = nightFactor * 0.92;
      built.starsGroup.rotation.y = elapsed * 0.006;

      // Building windows, street lamps, and headlights light up at night!
      const winEmissive = nightFactor * 1.45;
      for (let i = 0; i < built.nightWindowMaterials.length; i++) {
        built.nightWindowMaterials[i].emissiveIntensity = winEmissive;
      }
      const bulbEmissive = nightFactor * 2.4;
      for (let i = 0; i < built.nightBulbMaterials.length; i++) {
        built.nightBulbMaterials[i].emissiveIntensity = bulbEmissive;
      }
      for (let i = 0; i < built.nightPointLights.length; i++) {
        const p = built.nightPointLights[i];
        p.light.intensity = p.maxIntensity * nightFactor;
      }

      // 3. Living Scene Animations: Thai Flag, Cars, Clouds
      const posAttr = built.flagMesh.geometry.attributes.position as THREE.BufferAttribute;
      const basePos = built.flagBasePositions;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = basePos[i * 3];
        const by = basePos[i * 3 + 1];
        const wave = Math.sin(bx * 1.3 - elapsed * 4.2 + by * 0.4) * (bx / 4.6) * 0.32;
        posAttr.setZ(i, wave);
      }
      posAttr.needsUpdate = true;

      for (let i = 0; i < built.cars.length; i++) {
        const c = built.cars[i];
        c.group.position.x += c.dir * c.speed * delta;
        if (c.dir === 1 && c.group.position.x > c.limitX) c.group.position.x = -c.limitX;
        if (c.dir === -1 && c.group.position.x < -c.limitX) c.group.position.x = c.limitX;
        c.headlightsMat.emissiveIntensity = nightFactor * 2.5;
      }

      for (let i = 0; i < built.clouds.length; i++) {
        const cl = built.clouds[i];
        cl.position.x += (1.2 + (i % 3) * 0.4) * delta;
        if (cl.position.x > 140) cl.position.x = -140;
        cl.visible = curHour >= 5.2 && curHour <= 19.8;
      }

      // 4. Render & Update Floating Thai Labels
      renderer.render(scene, camera);
      const cw = container.clientWidth || window.innerWidth;
      const ch = container.clientHeight || window.innerHeight;
      updateFloatingLabels(cw, ch);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      tick();
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      built.disposables.geometries.forEach((g) => g.dispose());
      built.disposables.materials.forEach((m) => m.dispose());
      built.disposables.textures.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      {/* Isolated WebGL mount container */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Floating Thai Building Labels (projected over 3D buildings) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {MAP_LOCATIONS.map((loc) => {
          const isSelected = selectedId === loc.id;
          return (
            <button
              key={loc.id}
              ref={(el) => {
                labelRefs.current[loc.id] = el;
              }}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectLocation(loc.id);
              }}
              style={{ willChange: 'transform, opacity' }}
              className={`absolute top-0 left-0 px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shadow-md border transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                isSelected
                  ? 'bg-amber-500 text-slate-950 border-white shadow-lg'
                  : 'bg-white/92 dark:bg-slate-900/90 text-slate-800 dark:text-slate-100 border-slate-200/90 dark:border-slate-700 hover:bg-amber-50 dark:hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <span
                  className="inline-block w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: isSelected ? '#0f172a' : loc.accentColor }}
                />
                <span>{loc.shortName}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
