import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Shuffle, Pause, Play } from 'lucide-react';

type Axis = 'x' | 'y' | 'z';
type FaceKey = 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz';

interface Sticker {
  color: string;
  text: string;
  textColor: string;
}

interface Cubie {
  id: string;
  x: number; // -1, 0, 1
  y: number; // -1, 0, 1 (screen Y down)
  z: number; // -1, 0, 1 (screen Z out)
  faces: Partial<Record<FaceKey, Sticker>>;
}

interface Move {
  label: string;
  axis: Axis;
  layer: -1 | 0 | 1;
  dir: 1 | -1; // +1 = +90deg around axis
}

const CUBIE_SIZE = 54;
const GAP = 4;
const STEP = CUBIE_SIZE + GAP;
const HALF = CUBIE_SIZE / 2;

const FACE_STYLE: Record<FaceKey, { bg: string; label: string; color: string }> = {
  pz: { bg: '#d6cbb6', label: 'RAW', color: '#271c14' },      // Front: Sandstone
  nz: { bg: '#2d7a55', label: 'OK', color: '#e9fff4' },       // Back: Confirmed Emerald
  px: { bg: '#cb922a', label: '?', color: '#271c14' },        // Right: Unclear Amber
  nx: { bg: '#a83c32', label: 'MISS', color: '#fdeae7' },     // Left: Missing Terracotta
  ny: { bg: '#f3e7d0', label: 'MAP', color: '#271c14' },      // Top: Blueprint Cream
  py: { bg: '#362b24', label: 'SEC', color: '#cb922a' },      // Bottom: Security Espresso
};

const MOVES: Move[] = [
  { label: 'U', axis: 'y', layer: -1, dir: 1 },
  { label: 'D', axis: 'y', layer: 1, dir: -1 },
  { label: 'R', axis: 'x', layer: 1, dir: 1 },
  { label: 'L', axis: 'x', layer: -1, dir: -1 },
  { label: 'F', axis: 'z', layer: 1, dir: 1 },
];

function createSolvedCube(): Cubie[] {
  const cubies: Cubie[] = [];
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        if (x === 0 && y === 0 && z === 0) continue;
        const faces: Partial<Record<FaceKey, Sticker>> = {};
        if (z === 1) faces.pz = { color: FACE_STYLE.pz.bg, text: x === 0 && y === 0 ? 'BR' : '·', textColor: FACE_STYLE.pz.color };
        if (z === -1) faces.nz = { color: FACE_STYLE.nz.bg, text: x === 0 && y === 0 ? 'OK' : '·', textColor: FACE_STYLE.nz.color };
        if (x === 1) faces.px = { color: FACE_STYLE.px.bg, text: y === 0 && z === 0 ? '?' : '·', textColor: FACE_STYLE.px.color };
        if (x === -1) faces.nx = { color: FACE_STYLE.nx.bg, text: y === 0 && z === 0 ? '!' : '·', textColor: FACE_STYLE.nx.color };
        if (y === -1) faces.ny = { color: FACE_STYLE.ny.bg, text: x === 0 && z === 0 ? 'MAP' : '·', textColor: FACE_STYLE.ny.color };
        if (y === 1) faces.py = { color: FACE_STYLE.py.bg, text: x === 0 && z === 0 ? 'RLS' : '·', textColor: FACE_STYLE.py.color };
        cubies.push({ id: `${x}_${y}_${z}`, x, y, z, faces });
      }
    }
  }
  return cubies;
}

// Rotate a 3D point by +90° or -90° around the given axis (matching CSS right-hand rule)
function rotateCoord(x: number, y: number, z: number, axis: Axis, dir: 1 | -1): [number, number, number] {
  if (axis === 'x') {
    return dir === 1 ? [x, -z, y] : [x, z, -y];
  }
  if (axis === 'y') {
    return dir === 1 ? [z, y, -x] : [-z, y, x];
  }
  // z
  return dir === 1 ? [-y, x, z] : [y, -x, z];
}

// Rotate face keys using exact same right-hand rule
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

function applyMoveToCubies(cubies: Cubie[], move: Move): Cubie[] {
  return cubies.map((c) => {
    const inLayer =
      (move.axis === 'x' && c.x === move.layer) ||
      (move.axis === 'y' && c.y === move.layer) ||
      (move.axis === 'z' && c.z === move.layer);
    if (!inLayer) return c;
    const [nx, ny, nz] = rotateCoord(c.x, c.y, c.z, move.axis, move.dir);
    return {
      ...c,
      x: nx,
      y: ny,
      z: nz,
      faces: rotateFaces(c.faces, move.axis, move.dir),
    };
  });
}

function getCubieFaceTransform(face: FaceKey): string {
  switch (face) {
    case 'pz': return `translateZ(${HALF}px)`;
    case 'nz': return `rotateY(180deg) translateZ(${HALF}px)`;
    case 'px': return `rotateY(90deg) translateZ(${HALF}px)`;
    case 'nx': return `rotateY(-90deg) translateZ(${HALF}px)`;
    case 'ny': return `rotateX(90deg) translateZ(${HALF}px)`;
    case 'py': return `rotateX(-90deg) translateZ(${HALF}px)`;
  }
}

export const BriefPuzzleCube: React.FC = () => {
  const [cubies, setCubies] = useState<Cubie[]>(() => createSolvedCube());
  const [history, setHistory] = useState<Move[]>([]);
  const [activeMove, setActiveMove] = useState<Move | null>(null);
  const [activeAngle, setActiveAngle] = useState(0);
  const [queue, setQueue] = useState<Move[]>([]);
  const [isAnimating, setIsAnimating] = useState(false);

  // Whole-cube orbit rotation
  const [viewRot, setViewRot] = useState({ rx: -24, ry: -34 });
  const [autoSpin, setAutoSpin] = useState(true);
  const dragging = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });

  // Gentle auto-orbit
  useEffect(() => {
    if (!autoSpin) return;
    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = now - prev;
      prev = now;
      if (!dragging.current) {
        setViewRot((r) => ({ rx: r.rx, ry: r.ry + dt * 0.018 }));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoSpin]);

  // Process move queue one animated 90° twist at a time
  useEffect(() => {
    if (isAnimating || queue.length === 0) return;
    const [nextMove, ...rest] = queue;
    setQueue(rest);
    setIsAnimating(true);
    setActiveMove(nextMove);
    setActiveAngle(0);

    // Kick CSS transition on next frame
    const raf = requestAnimationFrame(() => {
      setActiveAngle(nextMove.dir * 90);
    });

    const timer = window.setTimeout(() => {
      setCubies((prev) => applyMoveToCubies(prev, nextMove));
      setActiveMove(null);
      setActiveAngle(0);
      setIsAnimating(false);
    }, 310);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [queue, isAnimating]);

  const enqueueMove = useCallback((move: Move, recordHistory = true) => {
    if (recordHistory) {
      setHistory((prev) => [...prev, move]);
    }
    setQueue((prev) => [...prev, move]);
  }, []);

  const handleScramble = () => {
    const scrambleMoves: Move[] = [];
    for (let i = 0; i < 6; i++) {
      const base = MOVES[Math.floor(Math.random() * MOVES.length)];
      const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
      scrambleMoves.push({ ...base, dir });
    }
    setHistory((prev) => [...prev, ...scrambleMoves]);
    setQueue((prev) => [...prev, ...scrambleMoves]);
  };

  const handleSolve = () => {
    if (history.length === 0 && queue.length === 0) return;
    // Reverse the exact recorded move history so it accurately solves back!
    const fullHistory = [...history];
    const inverseMoves = fullHistory
      .reverse()
      .map((m) => ({ ...m, dir: (m.dir * -1) as 1 | -1 }));
    setHistory([]);
    setQueue(inverseMoves);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    lastPos.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    const dx = e.clientX - lastPos.current.x;
    const dy = e.clientY - lastPos.current.y;
    lastPos.current = { x: e.clientX, y: e.clientY };
    setViewRot((r) => ({
      rx: Math.max(-75, Math.min(75, r.rx - dy * 0.45)),
      ry: r.ry + dx * 0.45,
    }));
  };

  const handlePointerUp = () => {
    dragging.current = false;
  };

  const isCubieInActiveLayer = (c: Cubie) => {
    if (!activeMove) return false;
    return (
      (activeMove.axis === 'x' && c.x === activeMove.layer) ||
      (activeMove.axis === 'y' && c.y === activeMove.layer) ||
      (activeMove.axis === 'z' && c.z === activeMove.layer)
    );
  };

  const activeLayerTransform = activeMove
    ? activeMove.axis === 'x'
      ? `rotateX(${activeAngle}deg)`
      : activeMove.axis === 'y'
        ? `rotateY(${activeAngle}deg)`
        : `rotateZ(${activeAngle}deg)`
    : undefined;

  const renderCubie = (c: Cubie) => (
    <div
      key={c.id}
      className="preserve-3d absolute left-1/2 top-1/2"
      style={{
        width: CUBIE_SIZE,
        height: CUBIE_SIZE,
        marginLeft: -HALF,
        marginTop: -HALF,
        transform: `translate3d(${c.x * STEP}px, ${c.y * STEP}px, ${c.z * STEP}px)`,
      }}
    >
      {(['pz', 'nz', 'px', 'nx', 'py', 'ny'] as FaceKey[]).map((fk) => {
        const sticker = c.faces[fk];
        return (
          <div
            key={fk}
            className="absolute inset-0 flex items-center justify-center rounded-[7px] border-[2.5px] border-[#15110d]"
            style={{
              transform: getCubieFaceTransform(fk),
              backgroundColor: sticker ? sticker.color : '#1b1612',
              boxShadow: sticker
                ? 'inset 0 2px 4px rgba(255,255,255,0.22), inset 0 -3px 6px rgba(0,0,0,0.28)'
                : undefined,
              backfaceVisibility: 'hidden',
            }}
          >
            {sticker && (
              <span
                className="font-mono text-[11px] font-extrabold tracking-tight"
                style={{ color: sticker.textColor }}
              >
                {sticker.text}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );

  const staticCubies = cubies.filter((c) => !isCubieInActiveLayer(c));
  const rotatingCubies = cubies.filter((c) => isCubieInActiveLayer(c));

  return (
    <div className="flex flex-col items-center gap-5 select-none">
      {/* Draggable 3D Stage */}
      <div
        className="perspective-1200 relative flex h-[300px] w-[300px] cursor-grab items-center justify-center active:cursor-grabbing sm:h-[340px] sm:w-[340px]"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        title="Drag to rotate · Use buttons below to twist slices"
      >
        <div className="pointer-events-none absolute h-52 w-52 rounded-full bg-[#cb922a]/20 blur-3xl" />

        <div
          className="preserve-3d relative h-full w-full"
          style={{
            transform: `rotateX(${viewRot.rx}deg) rotateY(${viewRot.ry}deg)`,
          }}
        >
          {/* Stationary cubies */}
          {staticCubies.map(renderCubie)}

          {/* Active twisting slice layer */}
          {activeMove && (
            <div
              className="preserve-3d absolute inset-0"
              style={{
                transform: activeLayerTransform,
                transition: activeAngle === 0 ? 'none' : 'transform 290ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {rotatingCubies.map(renderCubie)}
            </div>
          )}
        </div>
      </div>

      {/* Rubik's Slice Twist Controls */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {MOVES.map((m) => (
          <button
            key={m.label}
            type="button"
            onClick={() => enqueueMove(m)}
            className="wabi-pill border border-[#804e30] bg-[#d6cbb6] px-2.5 py-1 font-mono text-[11px] font-bold text-[#271c14] shadow transition hover:bg-[#f3e7d0] active:scale-95"
            title={`Twist ${m.label} layer`}
          >
            {m.label}
          </button>
        ))}

        <button
          type="button"
          onClick={handleScramble}
          className="wabi-pill inline-flex items-center gap-1 border border-[#cb922a] bg-[#362b24] px-3 py-1 font-mono text-[11px] font-bold text-[#f3e7d0] transition hover:bg-[#271c14] active:scale-95"
        >
          <Shuffle className="h-3 w-3 text-[#cb922a]" />
          Scramble
        </button>

        <button
          type="button"
          onClick={handleSolve}
          disabled={history.length === 0}
          className="wabi-pill inline-flex items-center gap-1 border border-[#4dba8f]/60 bg-[#1f422c] px-3 py-1 font-mono text-[11px] font-bold text-[#d9f5e6] transition hover:bg-[#28563a] disabled:opacity-45"
        >
          <RotateCcw className="h-3 w-3" />
          Solve
        </button>

        <button
          type="button"
          onClick={() => setAutoSpin((v) => !v)}
          className="wabi-pill inline-flex items-center gap-1 border border-[#804e30]/60 bg-[#0b0f17]/80 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#cb922a] transition hover:border-[#cb922a]"
          aria-label="Toggle auto-orbit"
        >
          {autoSpin ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
        </button>
      </div>

      <p className="font-mono text-[11px] text-[#d6cbb6]/65">
        Drag to orbit · Press <strong>U / D / R / L / F</strong> or <strong>Scramble</strong> to twist layers
      </p>
    </div>
  );
};
