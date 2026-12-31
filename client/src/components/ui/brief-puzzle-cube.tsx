import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

type Axis = 'x' | 'y' | 'z';
type FaceKey = 'pz' | 'nz' | 'px' | 'nx' | 'ny' | 'py';

interface Sticker {
  bg: string;
  border: string;
  text: string;
  textColor: string;
}

interface Cubie {
  id: string;
  x: number;
  y: number;
  z: number;
  faces: Partial<Record<FaceKey, Sticker>>;
}

interface Move {
  axis: Axis;
  layer: -1 | 0 | 1;
  dir: 1 | -1;
}

export interface BriefPuzzleCubeProps {
  activePresetIndex?: number;
  autoSpinDefault?: boolean;
  showControls?: boolean;
}

export const CUBE_PRESETS = [
  { label: 'Intake', rx: -22, ry: -32 },
  { label: '3-Tag Engine', rx: -20, ry: 148 },
  { label: 'Blueprint', rx: -20, ry: -122 },
  { label: 'Scope Radar', rx: -20, ry: 58 },
  { label: 'Security', rx: 66, ry: -26 },
];

const CUBIE = 56;
const GAP = 4;
const STEP = CUBIE + GAP;
const HALF = CUBIE / 2;

const FACE_LABELS: Record<FaceKey, { bg: string; border: string; fg: string; labels: string[] }> = {
  pz: {
    bg: '#d6cbb6',
    border: '#804e30',
    fg: '#271c14',
    labels: ['RAW', 'SITE', 'DARK', 'GALL', 'BRIEF', 'FAST?', 'COPY?', 'BOOK?', 'FORM'],
  },
  nz: {
    bg: '#1f422c',
    border: '#4dba8f',
    fg: '#d9f5e6',
    labels: ['OK', 'OK', 'QUOTE', 'TAG', '3-TAG', 'FACT', 'CONF', 'TRACE', 'OK'],
  },
  px: {
    bg: '#5c3d14',
    border: '#cb922a',
    fg: '#f9ebd2',
    labels: ['HOME', 'HERO', 'GALL', 'CATS', 'MAP', 'ABOUT', 'BOOK', 'LIST', 'PDF'],
  },
  nx: {
    bg: '#5a221c',
    border: '#d66a5c',
    fg: '#f7dedb',
    labels: ['V1', 'LINK', 'CALL', 'DIFF', 'RADAR', 'SIGN', 'LOG', 'RLS', 'V2'],
  },
  ny: {
    bg: '#e6dcc8',
    border: '#8c7054',
    fg: '#271c14',
    labels: ['Q1?', 'Q2?', 'Q3?', 'RISK', 'ASK', 'REF?', 'DATE?', 'MAIL', 'WAIT'],
  },
  py: {
    bg: '#2c221b',
    border: '#cb922a',
    fg: '#f3e7d0',
    labels: ['ZOD', 'CSP', 'RATE', 'CORS', 'RLS', 'NO-RP', 'ENV', 'OWN', 'LOG'],
  },
};

function createSolvedCube(): Cubie[] {
  const cubies: Cubie[] = [];
  const idxMap: Record<FaceKey, number> = { pz: 0, nz: 0, px: 0, nx: 0, ny: 0, py: 0 };

  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        if (x === 0 && y === 0 && z === 0) continue;
        const faces: Partial<Record<FaceKey, Sticker>> = {};
        const addFace = (fk: FaceKey) => {
          const cfg = FACE_LABELS[fk];
          const text = cfg.labels[idxMap[fk]++ % cfg.labels.length];
          faces[fk] = { bg: cfg.bg, border: cfg.border, text, textColor: cfg.fg };
        };
        if (z === 1) addFace('pz');
        if (z === -1) addFace('nz');
        if (x === 1) addFace('px');
        if (x === -1) addFace('nx');
        if (y === -1) addFace('ny');
        if (y === 1) addFace('py');
        cubies.push({ id: `${x}_${y}_${z}`, x, y, z, faces });
      }
    }
  }
  return cubies;
}

function rotateCoord(x: number, y: number, z: number, axis: Axis, dir: 1 | -1): [number, number, number] {
  if (axis === 'x') return dir === 1 ? [x, -z, y] : [x, z, -y];
  if (axis === 'y') return dir === 1 ? [z, y, -x] : [-z, y, x];
  return dir === 1 ? [-y, x, z] : [y, -x, z];
}

function rotateFaces(faces: Partial<Record<FaceKey, Sticker>>, axis: Axis, dir: 1 | -1): Partial<Record<FaceKey, Sticker>> {
  const next: Partial<Record<FaceKey, Sticker>> = {};
  const map: Record<FaceKey, FaceKey> =
    axis === 'x'
      ? dir === 1
        ? { px: 'px', nx: 'nx', py: 'pz', pz: 'ny', ny: 'nz', nz: 'py' }
        : { px: 'px', nx: 'nx', pz: 'py', ny: 'pz', nz: 'ny', py: 'nz' }
      : axis === 'y'
        ? dir === 1
          ? { py: 'py', ny: 'ny', pz: 'nx', nx: 'nz', nz: 'px', px: 'pz' }
          : { py: 'py', ny: 'ny', nx: 'pz', nz: 'nx', px: 'nz', pz: 'px' }
        : dir === 1
          ? { pz: 'pz', nz: 'nz', px: 'py', py: 'nx', nx: 'ny', ny: 'px' }
          : { pz: 'pz', nz: 'nz', py: 'px', nx: 'py', ny: 'nx', px: 'ny' };

  for (const [key, val] of Object.entries(faces) as Array<[FaceKey, Sticker]>) {
    next[map[key]] = val;
  }
  return next;
}

function applyMove(cubies: Cubie[], move: Move): Cubie[] {
  return cubies.map((c) => {
    const inLayer =
      (move.axis === 'x' && c.x === move.layer) ||
      (move.axis === 'y' && c.y === move.layer) ||
      (move.axis === 'z' && c.z === move.layer);
    if (!inLayer) return c;
    const [nx, ny, nz] = rotateCoord(c.x, c.y, c.z, move.axis, move.dir);
    return { ...c, x: nx, y: ny, z: nz, faces: rotateFaces(c.faces, move.axis, move.dir) };
  });
}

function faceTransform(face: FaceKey): string {
  switch (face) {
    case 'pz': return `translateZ(${HALF}px)`;
    case 'nz': return `rotateY(180deg) translateZ(${HALF}px)`;
    case 'px': return `rotateY(90deg) translateZ(${HALF}px)`;
    case 'nx': return `rotateY(-90deg) translateZ(${HALF}px)`;
    case 'ny': return `rotateX(90deg) translateZ(${HALF}px)`;
    case 'py': return `rotateX(-90deg) translateZ(${HALF}px)`;
  }
}

// Resend-like smooth choreographed cycle (twists 4 slices out, then gracefully solves back in reverse!)
const CHOREOGRAPHY: Move[] = [
  { axis: 'y', layer: -1, dir: 1 },
  { axis: 'x', layer: 1, dir: 1 },
  { axis: 'z', layer: 1, dir: -1 },
  { axis: 'y', layer: 1, dir: -1 },
  // gracefully unwind back to crisp aligned BriefReady cube
  { axis: 'y', layer: 1, dir: 1 },
  { axis: 'z', layer: 1, dir: 1 },
  { axis: 'x', layer: 1, dir: -1 },
  { axis: 'y', layer: -1, dir: -1 },
];

export const BriefPuzzleCube: React.FC<BriefPuzzleCubeProps> = ({
  activePresetIndex,
  autoSpinDefault = true,
  showControls = true,
}) => {
  const [cubies, setCubies] = useState<Cubie[]>(() => createSolvedCube());
  const [activeMove, setActiveMove] = useState<Move | null>(null);
  const [twistAngle, setTwistAngle] = useState(0);
  const [isTwisting, setIsTwisting] = useState(false);

  const [activePreset, setActivePreset] = useState<number>(activePresetIndex ?? 0);
  const [isAuto, setIsAuto] = useState(autoSpinDefault);
  const [viewRot, setViewRot] = useState({ rx: -22, ry: -32 });
  const stepIdx = useRef(0);
  const hovered = useRef(false);
  const dragging = useRef(false);
  const lastPtr = useRef({ x: 0, y: 0 });

  // Sync preset selection from LandingPage left mode pills
  useEffect(() => {
    if (activePresetIndex !== undefined) {
      setActivePreset(activePresetIndex);
      setIsAuto(false);
      setViewRot({
        rx: CUBE_PRESETS[activePresetIndex].rx,
        ry: CUBE_PRESETS[activePresetIndex].ry,
      });
      setCubies(createSolvedCube());
      setActiveMove(null);
      setTwistAngle(0);
      setIsTwisting(false);
      stepIdx.current = 0;
    }
  }, [activePresetIndex]);

  // Continuous silky Resend-style orbital drift
  useEffect(() => {
    if (!isAuto) return;
    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = now - prev;
      prev = now;
      if (!dragging.current) {
        setViewRot((r) => ({
          rx: -22 + Math.sin(now * 0.00045) * 6,
          ry: r.ry + dt * 0.016,
        }));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isAuto]);

  // Resend-style slow weighted autonomous slice twists (twist out -> unwind cleanly back)
  useEffect(() => {
    if (!isAuto || isTwisting) return;
    const delay = window.setTimeout(() => {
      if (hovered.current || dragging.current) return;
      const move = CHOREOGRAPHY[stepIdx.current % CHOREOGRAPHY.length];
      stepIdx.current += 1;
      setIsTwisting(true);
      setActiveMove(move);
      setTwistAngle(0);

      requestAnimationFrame(() => {
        setTwistAngle(move.dir * 90);
      });

      window.setTimeout(() => {
        setCubies((prev) => applyMove(prev, move));
        setActiveMove(null);
        setTwistAngle(0);
        setIsTwisting(false);
      }, 660);
    }, 1050);

    return () => window.clearTimeout(delay);
  }, [isAuto, isTwisting]);

  const handleSelectPreset = (idx: number) => {
    setActivePreset(idx);
    setIsAuto(false);
    setViewRot({ rx: CUBE_PRESETS[idx].rx, ry: CUBE_PRESETS[idx].ry });
    setCubies(createSolvedCube());
    setActiveMove(null);
    setTwistAngle(0);
    setIsTwisting(false);
    stepIdx.current = 0;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    lastPtr.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    const dx = e.clientX - lastPtr.current.x;
    const dy = e.clientY - lastPtr.current.y;
    lastPtr.current = { x: e.clientX, y: e.clientY };
    setViewRot((r) => ({
      rx: Math.max(-75, Math.min(75, r.rx - dy * 0.45)),
      ry: r.ry + dx * 0.45,
    }));
  };

  const handlePointerUp = () => {
    dragging.current = false;
  };

  const inActiveSlice = (c: Cubie) => {
    if (!activeMove) return false;
    return (
      (activeMove.axis === 'x' && c.x === activeMove.layer) ||
      (activeMove.axis === 'y' && c.y === activeMove.layer) ||
      (activeMove.axis === 'z' && c.z === activeMove.layer)
    );
  };

  const sliceTransform = activeMove
    ? activeMove.axis === 'x'
      ? `rotateX(${twistAngle}deg)`
      : activeMove.axis === 'y'
        ? `rotateY(${twistAngle}deg)`
        : `rotateZ(${twistAngle}deg)`
    : undefined;

  const renderCubie = (c: Cubie) => (
    <div
      key={c.id}
      className="preserve-3d absolute left-1/2 top-1/2"
      style={{
        width: CUBIE,
        height: CUBIE,
        marginLeft: -HALF,
        marginTop: -HALF,
        transform: `translate3d(${c.x * STEP}px, ${c.y * STEP}px, ${c.z * STEP}px)`,
      }}
    >
      {(['pz', 'nz', 'px', 'nx', 'py', 'ny'] as FaceKey[]).map((fk) => {
        const s = c.faces[fk];
        return (
          <div
            key={fk}
            className="absolute inset-0 flex items-center justify-center rounded-[7px] border"
            style={{
              transform: faceTransform(fk),
              backgroundColor: s ? s.bg : '#1b1510',
              borderColor: s ? s.border : '#2c221b',
              boxShadow: s
                ? 'inset 0 1px 2px rgba(255,255,255,0.28), inset 0 -3px 6px rgba(0,0,0,0.34)'
                : undefined,
              backfaceVisibility: 'hidden',
            }}
          >
            {s && (
              <span
                className="font-mono text-[8.5px] font-bold tracking-wider"
                style={{ color: s.textColor }}
              >
                {s.text}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );

  const staticCubies = cubies.filter((c) => !inActiveSlice(c));
  const rotatingCubies = cubies.filter((c) => inActiveSlice(c));

  return (
    <div className="flex flex-col items-center gap-5 select-none">
      {/* 3D Stage */}
      <div
        className="perspective-1200 relative flex h-[300px] w-[300px] cursor-grab items-center justify-center active:cursor-grabbing sm:h-[340px] sm:w-[340px]"
        onMouseEnter={() => {
          hovered.current = true;
        }}
        onMouseLeave={() => {
          hovered.current = false;
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        title="Drag to rotate · Hover to pause twist"
      >
        <div className="pointer-events-none absolute h-56 w-56 rounded-full bg-[#cb922a]/20 blur-3xl" />

        <div
          className="preserve-3d relative h-full w-full"
          style={{
            transform: `rotateX(${viewRot.rx}deg) rotateY(${viewRot.ry}deg)`,
            transition: isAuto ? 'none' : 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {staticCubies.map(renderCubie)}

          {activeMove && (
            <div
              className="preserve-3d absolute inset-0"
              style={{
                transform: sliceTransform,
                transition: twistAngle === 0 ? 'none' : 'transform 620ms cubic-bezier(0.65, 0, 0.35, 1)',
              }}
            >
              {rotatingCubies.map(renderCubie)}
            </div>
          )}
        </div>
      </div>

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
              onClick={() => setIsAuto((v) => !v)}
              className="wabi-pill inline-flex items-center gap-1 border border-[#804e30]/50 bg-[#0b0f17]/75 px-2.5 py-1 font-mono text-[10px] font-medium text-[#cb922a] transition hover:border-[#cb922a]"
            >
              {isAuto ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {isAuto ? 'Pause' : 'Auto Twist'}
            </button>
          </div>
          <p className="font-mono text-[11px] text-[#d6cbb6]/65">
            Drag to orbit · Auto-twists &amp; realigns like a precision Rubik’s cube
          </p>
        </>
      )}
    </div>
  );
};
