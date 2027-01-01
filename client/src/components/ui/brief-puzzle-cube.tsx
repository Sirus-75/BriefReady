import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Pause, Play } from 'lucide-react';

type Axis = 'x' | 'y' | 'z';

interface Move {
  axis: Axis;
  layer: -1 | 0 | 1;
  dir: 1 | -1;
}

export interface BriefPuzzleCubeProps {
  activePresetIndex?: number;
  autoSpinDefault?: boolean;
  showControls?: boolean;
  portalActive?: boolean;
}

export const CUBE_PRESETS = [
  { label: 'Intake', rx: 0.42, ry: -0.58 },
  { label: '3-Tag Engine', rx: 0.36, ry: 2.56 },
  { label: 'Blueprint', rx: 0.36, ry: -2.14 },
  { label: 'Scope Radar', rx: 0.36, ry: 1.0 },
  { label: 'Security', rx: -1.18, ry: -0.45 },
];

const FACE_CONFIGS = [
  { key: '+x', bg: '#6d4816', border: '#d69d34', fg: '#fff2d8', labels: ['HOME', 'HERO', 'GALL', 'CATS', 'MAP', 'ABOUT', 'BOOK', 'LIST', 'PDF'] },
  { key: '-x', bg: '#6b2922', border: '#df7466', fg: '#ffe6e2', labels: ['V1', 'LINK', 'CALL', 'DIFF', 'RADAR', 'SIGN', 'LOG', 'RLS', 'V2'] },
  { key: '+y', bg: '#ebe1ce', border: '#997a5a', fg: '#271c14', labels: ['Q1?', 'Q2?', 'Q3?', 'RISK', 'ASK', 'REF?', 'DATE?', 'MAIL', 'WAIT'] },
  { key: '-y', bg: '#362920', border: '#d69d34', fg: '#f7ecda', labels: ['ZOD', 'CSP', 'RATE', 'CORS', 'RLS', 'NO-RP', 'ENV', 'OWN', 'LOG'] },
  { key: '+z', bg: '#d6cbb6', border: '#8c623d', fg: '#271c14', labels: ['RAW', 'SITE', 'DARK', 'GALL', 'BRIEF', 'FAST?', 'COPY?', 'BOOK?', 'FORM'] },
  { key: '-z', bg: '#235336', border: '#4dba8f', fg: '#e4fff1', labels: ['OK', 'OK', 'QUOTE', 'TAG', '3-TAG', 'FACT', 'CONF', 'TRACE', 'OK'] },
] as const;

// 14-move scramble across all axes & layers (including middle slices), paired with its exact reverse so it cleanly solves back.
const SCRAMBLE_MOVES: Move[] = [
  { axis: 'y', layer: 1, dir: 1 },
  { axis: 'x', layer: 1, dir: -1 },
  { axis: 'z', layer: 1, dir: 1 },
  { axis: 'y', layer: 0, dir: -1 },
  { axis: 'x', layer: -1, dir: 1 },
  { axis: 'z', layer: -1, dir: -1 },
  { axis: 'y', layer: -1, dir: 1 },
  { axis: 'x', layer: 0, dir: 1 },
  { axis: 'z', layer: 0, dir: -1 },
  { axis: 'y', layer: 1, dir: -1 },
  { axis: 'x', layer: 1, dir: 1 },
  { axis: 'z', layer: 1, dir: -1 },
  { axis: 'y', layer: -1, dir: -1 },
  { axis: 'x', layer: -1, dir: -1 },
];

const CHOREOGRAPHY: Move[] = [
  ...SCRAMBLE_MOVES,
  ...[...SCRAMBLE_MOVES].reverse().map((m) => ({ ...m, dir: (m.dir * -1) as 1 | -1 })),
];

function makeStickerTexture(bg: string, border: string, fg: string, text: string): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#18120e';
  ctx.fillRect(0, 0, size, size);

  const pad = 12;
  const r = 24;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.arcTo(size - pad, pad, size - pad, size - pad, r);
  ctx.arcTo(size - pad, size - pad, pad, size - pad, r);
  ctx.arcTo(pad, size - pad, pad, pad, r);
  ctx.arcTo(pad, pad, size - pad, pad, r);
  ctx.closePath();
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = border;
  ctx.stroke();

  const grad = ctx.createLinearGradient(0, pad, 0, size * 0.55);
  grad.addColorStop(0, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.fillStyle = fg;
  ctx.font = 'bold 48px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, size / 2, size / 2 + 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export const BriefPuzzleCube: React.FC<BriefPuzzleCubeProps> = ({
  activePresetIndex,
  autoSpinDefault = true,
  showControls = true,
  portalActive = false,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [activePreset, setActivePreset] = useState<number>(activePresetIndex ?? 0);
  const [isAuto, setIsAuto] = useState(autoSpinDefault);

  const apiRef = useRef<{
    setAuto: (v: boolean) => void;
    focusPreset: (idx: number) => void;
    setPortal: (active: boolean) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 340;
    const height = container.clientHeight || 340;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0, 8.2);

    scene.add(new THREE.AmbientLight(0xfff4e0, 0.95));
    const key = new THREE.DirectionalLight(0xfff2d6, 1.35);
    key.position.set(5, 7, 8);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xcb922a, 0.65);
    rim.position.set(-6, -4, -6);
    scene.add(rim);

    const orbitGroup = new THREE.Group();
    orbitGroup.rotation.set(CUBE_PRESETS[0].rx, CUBE_PRESETS[0].ry, 0);
    scene.add(orbitGroup);

    const cubeGroup = new THREE.Group();
    orbitGroup.add(cubeGroup);

    const pivotGroup = new THREE.Group();
    cubeGroup.add(pivotGroup);

    const cubieGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0x1c1612,
      roughness: 0.45,
      metalness: 0.15,
    });

    const textures: THREE.CanvasTexture[] = [];
    const materials: THREE.Material[] = [innerMat];
    const cubies: THREE.Mesh[] = [];
    const homeTransforms: Array<{ pos: THREE.Vector3; quat: THREE.Quaternion }> = [];
    const counters = [0, 0, 0, 0, 0, 0];

    const makeFaceMat = (faceIdx: number) => {
      const cfg = FACE_CONFIGS[faceIdx];
      const text = cfg.labels[counters[faceIdx]++ % cfg.labels.length];
      const tex = makeStickerTexture(cfg.bg, cfg.border, cfg.fg, text);
      textures.push(tex);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.34,
        metalness: 0.12,
      });
      materials.push(mat);
      return mat;
    };

    const step = 1.02;
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          if (x === 0 && y === 0 && z === 0) continue;
          const mats = [
            x === 1 ? makeFaceMat(0) : innerMat,
            x === -1 ? makeFaceMat(1) : innerMat,
            y === 1 ? makeFaceMat(2) : innerMat,
            y === -1 ? makeFaceMat(3) : innerMat,
            z === 1 ? makeFaceMat(4) : innerMat,
            z === -1 ? makeFaceMat(5) : innerMat,
          ];
          const mesh = new THREE.Mesh(cubieGeo, mats);
          mesh.position.set(x * step, y * step, z * step);
          cubeGroup.add(mesh);
          cubies.push(mesh);
          homeTransforms.push({ pos: mesh.position.clone(), quat: mesh.quaternion.clone() });
        }
      }
    }

    let auto = autoSpinDefault;
    let portal = portalActive;
    let hovered = false;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let targetRot: { rx: number; ry: number } | null = null;
    let stepIdx = 0;
    let waitTimer = 380;
    let activeTwist: {
      move: Move;
      members: THREE.Mesh[];
      elapsed: number;
      duration: number;
    } | null = null;

    const resetToSolved = () => {
      if (activeTwist) {
        for (const m of activeTwist.members) cubeGroup.attach(m);
        activeTwist = null;
      }
      pivotGroup.rotation.set(0, 0, 0);
      cubies.forEach((m, i) => {
        m.position.copy(homeTransforms[i].pos);
        m.quaternion.copy(homeTransforms[i].quat);
      });
      stepIdx = 0;
      waitTimer = 420;
    };

    const startNextTwist = (duration = 310) => {
      const move = CHOREOGRAPHY[stepIdx % CHOREOGRAPHY.length];
      stepIdx += 1;
      pivotGroup.rotation.set(0, 0, 0);
      pivotGroup.updateMatrixWorld(true);
      const members = cubies.filter((c) => Math.round(c.position[move.axis] / step) === move.layer);
      for (const m of members) pivotGroup.attach(m);
      activeTwist = { move, members, elapsed: 0, duration };
    };

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      targetRot = null;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      orbitGroup.rotation.y += dx * 0.008;
      orbitGroup.rotation.x = Math.max(-1.35, Math.min(1.35, orbitGroup.rotation.x + dy * 0.008));
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const onEnter = () => {
      hovered = true;
    };
    const onLeave = () => {
      hovered = false;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('mouseenter', onEnter);
    renderer.domElement.addEventListener('mouseleave', onLeave);

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 340;
      const h = container.clientHeight || 340;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let raf = 0;
    let prev = performance.now();
    const animate = (now: number) => {
      const dt = Math.min(50, now - prev);
      prev = now;

      if (portal) {
        // Real 3D cinematic portal zoom: spin cube fast + drive camera right into it!
        orbitGroup.rotation.y += dt * 0.0052;
        orbitGroup.rotation.x += dt * 0.0018;
        camera.position.z = Math.max(1.8, camera.position.z - dt * 0.0092);
        if (!activeTwist) startNextTwist(220);
      } else {
        camera.position.z += (8.2 - camera.position.z) * 0.12;
        if (targetRot) {
          orbitGroup.rotation.x += (targetRot.rx - orbitGroup.rotation.x) * 0.14;
          orbitGroup.rotation.y += (targetRot.ry - orbitGroup.rotation.y) * 0.14;
          if (
            Math.abs(targetRot.rx - orbitGroup.rotation.x) < 0.003 &&
            Math.abs(targetRot.ry - orbitGroup.rotation.y) < 0.003
          ) {
            targetRot = null;
          }
        } else if (auto && !dragging) {
          orbitGroup.rotation.y += dt * 0.00055;
          orbitGroup.rotation.x = 0.38 + Math.sin(now * 0.0006) * 0.1;
        }
      }

      if (activeTwist) {
        activeTwist.elapsed += dt;
        const p = Math.min(1, activeTwist.elapsed / activeTwist.duration);
        pivotGroup.rotation[activeTwist.move.axis] = easeInOutCubic(p) * (Math.PI / 2) * activeTwist.move.dir;
        if (p >= 1) {
          pivotGroup.updateMatrixWorld(true);
          for (const m of activeTwist.members) {
            cubeGroup.attach(m);
            m.position.set(
              Math.round(m.position.x / step) * step,
              Math.round(m.position.y / step) * step,
              Math.round(m.position.z / step) * step
            );
          }
          pivotGroup.rotation.set(0, 0, 0);
          activeTwist = null;
          waitTimer = 220;
        }
      } else if (auto && !hovered && !dragging) {
        waitTimer -= dt;
        if (waitTimer <= 0) startNextTwist(270);
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);

    apiRef.current = {
      setAuto(v: boolean) {
        auto = v;
        if (v) targetRot = null;
      },
      focusPreset(idx: number) {
        auto = false;
        resetToSolved();
        targetRot = { rx: CUBE_PRESETS[idx].rx, ry: CUBE_PRESETS[idx].ry };
      },
      setPortal(active: boolean) {
        portal = active;
        if (active) {
          targetRot = null;
        }
      },
    };

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('mouseenter', onEnter);
      renderer.domElement.removeEventListener('mouseleave', onLeave);
      cubieGeo.dispose();
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      renderer.domElement.remove();
      apiRef.current = null;
    };
  }, [autoSpinDefault]);

  useEffect(() => {
    apiRef.current?.setPortal(portalActive);
  }, [portalActive]);

  useEffect(() => {
    if (activePresetIndex !== undefined && apiRef.current) {
      setActivePreset(activePresetIndex);
      setIsAuto(false);
      apiRef.current.focusPreset(activePresetIndex);
    }
  }, [activePresetIndex]);

  const handleSelectPreset = (idx: number) => {
    setActivePreset(idx);
    setIsAuto(false);
    apiRef.current?.focusPreset(idx);
  };

  const handleToggleAuto = () => {
    setIsAuto((prev) => {
      const next = !prev;
      apiRef.current?.setAuto(next);
      return next;
    });
  };

  return (
    <div className="flex flex-col items-center gap-4 select-none">
      <div
        ref={mountRef}
        className="relative h-[265px] w-[265px] cursor-grab touch-none active:cursor-grabbing sm:h-[340px] sm:w-[340px]"
        style={{
          background: 'radial-gradient(circle, rgba(203,146,42,0.16) 0%, rgba(20,15,11,0) 64%)',
        }}
        title="Drag to orbit · Hover to pause"
      />

      {showControls && (
        <>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {CUBE_PRESETS.map((p, idx) => {
              const active = !isAuto && activePreset === idx;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => handleSelectPreset(idx)}
                  className={`wabi-pill border px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
                    active
                      ? 'border-[#cb922a] bg-[#362b24] text-[#f3e7d0]'
                      : 'border-[#804e30]/60 bg-[#d6cbb6]/90 text-[#271c14] hover:bg-[#e2d7c2]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleToggleAuto}
              className="wabi-pill inline-flex items-center gap-1 border border-[#804e30]/50 bg-[#0b0f17]/75 px-2.5 py-1 font-mono text-[10px] font-medium text-[#cb922a] transition hover:border-[#cb922a]"
            >
              {isAuto ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {isAuto ? 'Pause' : 'Auto Twist'}
            </button>
          </div>
          <p className="font-mono text-[11px] text-[#d6cbb6]/65">
            Drag to orbit
          </p>
        </>
      )}
    </div>
  );
};
