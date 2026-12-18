import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getTextures } from './textures';
import { useVillaStore } from '../store/useVillaStore';
import { getRoutineSnapshot } from '../config/routineSchedule';

interface TableWithLegsProps {
  pos: [number, number, number]; // [x, floorY, z]
  size: [number, number, number]; // [width, topThickness, depth]
  height: number; // total height from floorY to tabletop top
  topColor?: string;
  topTexture?: THREE.CanvasTexture;
  legColor?: string;
  legRadius?: number;
}

const TableWithLegs: React.FC<TableWithLegsProps> = ({
  pos,
  size,
  height,
  topColor = '#8a5a36',
  topTexture,
  legColor = '#1e293b',
  legRadius = 0.032,
}) => {
  const [w, t, d] = size;
  const legH = Math.max(0.05, height - t);
  const ox = w / 2 - legRadius - 0.04;
  const oz = d / 2 - legRadius - 0.04;

  return (
    <group position={pos}>
      {/* Tabletop */}
      <mesh position={[0, height - t / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, t, d]} />
        <meshStandardMaterial
          map={topTexture}
          color={topColor}
          roughness={0.45}
          metalness={0.08}
        />
      </mesh>
      {/* 4 Slim Grounded Legs touching floorY */}
      {[
        [-ox, -oz],
        [ox, -oz],
        [-ox, oz],
        [ox, oz],
      ].map(([lx, lz], idx) => (
        <mesh key={idx} position={[lx, legH / 2, lz]}>
          <cylinderGeometry args={[legRadius, legRadius * 0.85, legH, 8]} />
          <meshStandardMaterial color={legColor} roughness={0.45} metalness={0.55} />
        </mesh>
      ))}
      {/* Slim under-table steel apron rails (no shadow) */}
      {[
        { pos: [0, height - t - 0.02, -oz] as [number, number, number], args: [ox * 2, 0.03, 0.025] as [number, number, number] },
        { pos: [0, height - t - 0.02, oz] as [number, number, number], args: [ox * 2, 0.03, 0.025] as [number, number, number] },
      ].map((rail, i) => (
        <mesh key={`ap-${i}`} position={rail.pos}>
          <boxGeometry args={rail.args} />
          <meshStandardMaterial color={legColor} roughness={0.45} metalness={0.55} />
        </mesh>
      ))}
    </group>
  );
};

interface DiningChairProps {
  pos: [number, number, number]; // [x, floorY, z]
  rotY?: number;
  seatColor?: string;
  frameColor?: string;
}

const DiningChair: React.FC<DiningChairProps> = ({
  pos,
  rotY = 0,
  seatColor = '#475569',
  frameColor = '#1e293b',
}) => {
  const legH = 0.4;
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      {/* Upholstered Seat Cushion (top at 0.44 above floorY) */}
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 0.045, 0.42]} />
        <meshStandardMaterial color={seatColor} roughness={0.75} />
      </mesh>
      {/* Slim Steel Backrest Uprights + Modern Padded Backrest (no shadow) */}
      {[-0.14, 0.14].map((rx, idx) => (
        <mesh key={`up-${idx}`} position={[rx, 0.57, -0.185]}>
          <cylinderGeometry args={[0.013, 0.013, 0.28, 6]} />
          <meshStandardMaterial color={frameColor} roughness={0.4} metalness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, 0.72, -0.19]}>
        <boxGeometry args={[0.4, 0.28, 0.045]} />
        <meshStandardMaterial color={seatColor} roughness={0.75} />
      </mesh>
      {/* 4 Slim Grounded Legs (no shadow) */}
      {[
        [-0.17, -0.17],
        [0.17, -0.17],
        [-0.17, 0.17],
        [0.17, 0.17],
      ].map(([lx, lz], idx) => (
        <mesh key={idx} position={[lx, legH / 2, lz]}>
          <cylinderGeometry args={[0.016, 0.014, legH, 8]} />
          <meshStandardMaterial color={frameColor} roughness={0.4} metalness={0.6} />
        </mesh>
      ))}
    </group>
  );
};

const ErgonomicOfficeChair: React.FC<{ pos: [number, number, number]; rotY?: number }> = ({
  pos,
  rotY = 0,
}) => (
  <group position={pos} rotation={[0, rotY, 0]}>
    {/* 5-star caster base resting flush on floorY */}
    {[0, 1, 2, 3, 4].map((i) => {
      const a = (i / 5) * Math.PI * 2;
      return (
        <group key={i} rotation={[0, a, 0]}>
          <mesh position={[0, 0.045, 0.15]} castShadow>
            <boxGeometry args={[0.045, 0.03, 0.3]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.022, 0.28]}>
            <cylinderGeometry args={[0.022, 0.022, 0.03, 8]} />
            <meshStandardMaterial color="#0f172a" roughness={0.7} />
          </mesh>
        </group>
      );
    })}
    {/* Gas-lift center column */}
    <mesh position={[0, 0.23, 0]} castShadow>
      <cylinderGeometry args={[0.032, 0.036, 0.34, 10]} />
      <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.25} />
    </mesh>
    {/* Ergonomic seat cushion (top at 0.44 above floorY) */}
    <mesh position={[0, 0.41, 0.02]} castShadow receiveShadow>
      <boxGeometry args={[0.5, 0.065, 0.48]} />
      <meshStandardMaterial color="#1e293b" roughness={0.8} />
    </mesh>
    {/* Backrest spine + lumbar pad (at -Z so sitter faces +Z) */}
    <mesh position={[0, 0.56, -0.23]} rotation={[-0.12, 0, 0]} castShadow>
      <boxGeometry args={[0.09, 0.32, 0.04]} />
      <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
    </mesh>
    <mesh position={[0, 0.75, -0.22]} rotation={[-0.08, 0, 0]} castShadow>
      <boxGeometry args={[0.44, 0.56, 0.06]} />
      <meshStandardMaterial color="#1e293b" roughness={0.78} />
    </mesh>
    {/* Headrest */}
    <mesh position={[0, 1.09, -0.23]} castShadow>
      <boxGeometry args={[0.26, 0.14, 0.06]} />
      <meshStandardMaterial color="#0f172a" roughness={0.75} />
    </mesh>
    {/* Armrests */}
    {[-0.27, 0.27].map((ax, idx) => (
      <group key={idx} position={[ax, 0.51, 0]}>
        <mesh position={[0, -0.05, 0]}>
          <boxGeometry args={[0.035, 0.14, 0.04]} />
          <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.03, 0.02]} castShadow>
          <boxGeometry args={[0.06, 0.03, 0.28]} />
          <meshStandardMaterial color="#0f172a" roughness={0.6} />
        </mesh>
      </group>
    ))}
  </group>
);

const FramedPainting: React.FC<{
  pos: [number, number, number];
  rotY?: number;
  size?: [number, number];
  accent?: string;
  secondary?: string;
}> = ({
  pos,
  rotY = 0,
  size = [1.1, 0.72],
  accent = '#0ea5e9',
  secondary = '#f59e0b',
}) => (
  <group position={pos} rotation={[0, rotY, 0]}>
    <mesh>
      <boxGeometry args={[size[0] + 0.08, size[1] + 0.08, 0.03]} />
      <meshStandardMaterial color="#271c15" roughness={0.6} />
    </mesh>
    <mesh position={[0, 0, 0.017]}>
      <planeGeometry args={size} />
      <meshStandardMaterial color="#f8fafc" roughness={0.9} />
    </mesh>
    {/* Minimalist geometric blocks */}
    <mesh position={[-size[0] * 0.18, size[1] * 0.08, 0.02]}>
      <planeGeometry args={[size[0] * 0.36, size[1] * 0.56]} />
      <meshStandardMaterial color={accent} roughness={0.85} />
    </mesh>
    <mesh position={[size[0] * 0.2, -size[1] * 0.1, 0.021]}>
      <planeGeometry args={[size[0] * 0.32, size[1] * 0.44]} />
      <meshStandardMaterial color={secondary} roughness={0.85} />
    </mesh>
    <mesh position={[size[0] * 0.16, size[1] * 0.22, 0.022]}>
      <circleGeometry args={[size[1] * 0.13, 12]} />
      <meshStandardMaterial color="#1e293b" roughness={0.8} />
    </mesh>
  </group>
);

const PottedPlant: React.FC<{ pos: [number, number, number]; scale?: number }> = ({
  pos,
  scale = 1,
}) => (
  <group position={pos} scale={[scale, scale, scale]}>
    {/* Open-ended ceramic pot body + bottom cap so soil never z-fights rim */}
    <mesh position={[0, 0.19, 0]} castShadow>
      <cylinderGeometry args={[0.21, 0.15, 0.38, 12, 1, true]} />
      <meshStandardMaterial color="#e2e8f0" roughness={0.55} side={THREE.DoubleSide} />
    </mesh>
    <mesh position={[0, 0.01, 0]}>
      <cylinderGeometry args={[0.15, 0.15, 0.02, 12]} />
      <meshStandardMaterial color="#cbd5e1" roughness={0.65} />
    </mesh>
    <mesh position={[0, 0.38, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.205, 0.015, 8, 12]} />
      <meshStandardMaterial color="#f1f5f9" roughness={0.45} />
    </mesh>
    {/* Soil disc recessed 3cm below rim (top = 0.35 < 0.38) */}
    <mesh position={[0, 0.335, 0]}>
      <cylinderGeometry args={[0.19, 0.185, 0.03, 12]} />
      <meshStandardMaterial color="#3f2b1d" roughness={0.95} />
    </mesh>
    {/* Fanned low-poly tropical leaves */}
    {[0, 1, 2, 3, 4, 5].map((i) => {
      const yaw = (i / 6) * Math.PI * 2;
      const tilt = 0.42 + (i % 2) * 0.22;
      const len = 0.44 + (i % 3) * 0.06;
      return (
        <group key={i} position={[0, 0.34, 0]} rotation={[0, yaw, 0]}>
          <mesh position={[0, len * 0.5, 0.08]} rotation={[tilt, 0, 0]}>
            <boxGeometry args={[0.14, len, 0.02]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#15803d' : '#16a34a'} roughness={0.75} />
          </mesh>
        </group>
      );
    })}
  </group>
);

const AirConditionerUnit: React.FC<{
  pos: [number, number, number];
  rotY?: number;
  on: boolean;
}> = ({ pos, rotY = 0, on }) => {
  const flapRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (flapRef.current) {
      const targetAngle = on ? 0.58 : 0.04;
      flapRef.current.rotation.x = THREE.MathUtils.lerp(
        flapRef.current.rotation.x,
        targetAngle,
        Math.min(1, delta * 5)
      );
    }
  });

  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      {/* Always modern matte-white main housing */}
      <mesh castShadow>
        <boxGeometry args={[1.05, 0.28, 0.22]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.32} metalness={0.05} />
      </mesh>
      {/* Slim decorative front accent trim */}
      <mesh position={[0, 0.02, 0.112]}>
        <boxGeometry args={[0.98, 0.015, 0.008]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.3} />
      </mesh>
      {/* Recessed dark air vent opening */}
      <mesh position={[-0.04, -0.095, 0.105]}>
        <boxGeometry args={[0.84, 0.045, 0.02]} />
        <meshStandardMaterial color="#1e293b" roughness={0.7} />
      </mesh>
      {/* Articulated air louver flap */}
      <group ref={flapRef} position={[-0.04, -0.1, 0.115]}>
        <mesh position={[0, -0.015, 0.012]}>
          <boxGeometry args={[0.84, 0.014, 0.045]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
        </mesh>
      </group>
      {/* Small status LED at bottom-right corner: bright green when ON, dim red when OFF */}
      <mesh position={[0.42, -0.075, 0.114]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.016, 0.016, 0.01, 10]} />
        <meshStandardMaterial
          color={on ? '#22c55e' : '#7f1d1d'}
          emissive={on ? '#22c55e' : '#ef4444'}
          emissiveIntensity={on ? 2.8 : 0.45}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
};

const OpenBookcase: React.FC<{ pos: [number, number, number]; rotY?: number }> = ({
  pos,
  rotY = 0,
}) => (
  <group position={pos} rotation={[0, rotY, 0]}>
    {/* Side panels & top/bottom */}
    <mesh position={[-0.78, 0.95, 0]} castShadow>
      <boxGeometry args={[0.05, 1.9, 0.38]} />
      <meshStandardMaterial color="#5c3820" roughness={0.6} />
    </mesh>
    <mesh position={[0.78, 0.95, 0]} castShadow>
      <boxGeometry args={[0.05, 1.9, 0.38]} />
      <meshStandardMaterial color="#5c3820" roughness={0.6} />
    </mesh>
    <mesh position={[0, 0.95, -0.17]}>
      <boxGeometry args={[1.56, 1.9, 0.03]} />
      <meshStandardMaterial color="#3e2514" roughness={0.7} />
    </mesh>
    {/* 5 shelves */}
    {[0.04, 0.5, 0.96, 1.42, 1.88].map((sy, idx) => (
      <mesh key={idx} position={[0, sy, 0]} castShadow>
        <boxGeometry args={[1.54, 0.04, 0.36]} />
        <meshStandardMaterial color="#6b4226" roughness={0.6} />
      </mesh>
    ))}
    {/* Colorful book blocks */}
    {[
      { x: -0.5, y: 0.64, h: 0.24, c: '#0ea5e9' },
      { x: -0.4, y: 0.63, h: 0.22, c: '#f59e0b' },
      { x: -0.3, y: 0.65, h: 0.26, c: '#ef4444' },
      { x: 0.25, y: 1.1, h: 0.24, c: '#10b981' },
      { x: 0.36, y: 1.09, h: 0.22, c: '#6366f1' },
      { x: 0.47, y: 1.11, h: 0.26, c: '#f97316' },
      { x: -0.35, y: 1.56, h: 0.24, c: '#ec4899' },
      { x: -0.24, y: 1.55, h: 0.22, c: '#38bdf8' },
    ].map((b, i) => (
      <mesh key={i} position={[b.x, b.y, 0.03]}>
        <boxGeometry args={[0.08, b.h, 0.22]} />
        <meshStandardMaterial color={b.c} roughness={0.7} />
      </mesh>
    ))}
  </group>
);

const WallShelfWithBooks: React.FC<{ pos: [number, number, number]; rotY?: number }> = ({
  pos,
  rotY = 0,
}) => (
  <group position={pos} rotation={[0, rotY, 0]}>
    <mesh castShadow>
      <boxGeometry args={[1.35, 0.04, 0.24]} />
      <meshStandardMaterial color="#6b4226" roughness={0.55} />
    </mesh>
    {[
      { x: -0.42, h: 0.24, c: '#38bdf8' },
      { x: -0.32, h: 0.21, c: '#f59e0b' },
      { x: -0.22, h: 0.25, c: '#10b981' },
      { x: -0.12, h: 0.2, c: '#f43f5e' },
      { x: 0.25, h: 0.22, c: '#818cf8' },
      { x: 0.35, h: 0.24, c: '#e2e8f0' },
    ].map((b, idx) => (
      <mesh key={idx} position={[b.x, 0.02 + b.h / 2, 0]}>
        <boxGeometry args={[0.075, b.h, 0.17]} />
        <meshStandardMaterial color={b.c} roughness={0.7} />
      </mesh>
    ))}
  </group>
);

const SHOWER_DROPLETS = 90;

const ShowerWaterEffect: React.FC<{ glowTex: THREE.CanvasTexture }> = ({ glowTex }) => {
  const groupRef = useRef<THREE.Group>(null);
  const dropsRef = useRef<THREE.Points>(null);
  const steamRefs = useRef<Array<THREE.Mesh | null>>([]);

  const { dropGeo, seeds } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const posArr = new Float32Array(SHOWER_DROPLETS * 3);
    const seedArr = new Float32Array(SHOWER_DROPLETS * 3); // [phase, radial, angle]
    for (let i = 0; i < SHOWER_DROPLETS; i++) {
      seedArr[i * 3] = (i * 0.6180339) % 1;
      seedArr[i * 3 + 1] = 0.03 + ((i * 19) % 10) * 0.015;
      seedArr[i * 3 + 2] = (i * 2.39996) % (Math.PI * 2);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    return { dropGeo: geo, seeds: seedArr };
  }, []);

  useEffect(() => {
    return () => {
      dropGeo.dispose();
    };
  }, [dropGeo]);

  useFrame(({ clock }) => {
    const { hour, dayOfWeek } = useVillaStore.getState().villaState.time;
    const active = getRoutineSnapshot(hour, dayOfWeek).showerActive;
    if (!groupRef.current) return;
    groupRef.current.visible = active;
    if (!active) return;

    const t = clock.getElapsedTime();
    if (dropsRef.current) {
      const attr = dropGeo.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < SHOWER_DROPLETS; i++) {
        const phase = seeds[i * 3];
        const rad = seeds[i * 3 + 1];
        const ang = seeds[i * 3 + 2];
        const cycle = (t * 1.9 + phase) % 1;
        const spread = 0.7 + cycle * 0.8;
        arr[i * 3] = 0.16 + Math.cos(ang) * rad * spread;
        arr[i * 3 + 1] = 1.9 - cycle * 1.82;
        arr[i * 3 + 2] = -0.15 + Math.sin(ang) * rad * spread;
      }
      attr.needsUpdate = true;
    }

    steamRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const cycle = (t * 0.38 + idx * 0.25) % 1;
      mesh.position.y = 0.55 + cycle * 1.25;
      const sc = 0.75 + cycle * 0.55;
      mesh.scale.set(sc, sc, 1);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(cycle * Math.PI) * 0.22;
    });
  });

  return (
    <group ref={groupRef} visible={false}>
      <points ref={dropsRef} geometry={dropGeo}>
        <pointsMaterial
          color="#bae6fd"
          size={0.032}
          transparent
          opacity={0.7}
          depthWrite={false}
        />
      </points>
      {[
        [-0.08, -0.05],
        [0.14, 0.12],
        [-0.12, 0.18],
        [0.1, -0.18],
      ].map(([sx, sz], idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            steamRefs.current[idx] = el;
          }}
          position={[sx, 0.9, sz]}
        >
          <planeGeometry args={[0.75, 0.75]} />
          <meshBasicMaterial
            map={glowTex}
            color="#f8fafc"
            transparent
            opacity={0.18}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
};

const FIREPLACE_SPARKS = 28;

const FLAME_SPECS = [
  // 3 outer deep-orange flames
  { x: -0.02, y: 0.44, z: -0.15, r: 0.12, h: 0.44, color: '#f97316', emissive: '#ea580c', intensity: 2.6, opacity: 0.82, freq: 11.2, phase: 0.0 },
  { x: 0.01, y: 0.48, z: 0.02, r: 0.14, h: 0.5, color: '#f97316', emissive: '#ea580c', intensity: 2.6, opacity: 0.82, freq: 13.4, phase: 1.4 },
  { x: -0.01, y: 0.43, z: 0.16, r: 0.11, h: 0.42, color: '#f97316', emissive: '#ea580c', intensity: 2.6, opacity: 0.82, freq: 12.1, phase: 2.8 },
  // 2 middle golden-yellow flames
  { x: -0.02, y: 0.42, z: -0.07, r: 0.095, h: 0.38, color: '#facc15', emissive: '#fbbf24', intensity: 3.0, opacity: 0.88, freq: 15.6, phase: 0.8 },
  { x: -0.02, y: 0.43, z: 0.09, r: 0.095, h: 0.39, color: '#facc15', emissive: '#fbbf24', intensity: 3.0, opacity: 0.88, freq: 16.8, phase: 3.6 },
  // 2 inner bright white-yellow core flames
  { x: -0.03, y: 0.38, z: -0.03, r: 0.065, h: 0.28, color: '#fef9c3', emissive: '#fef08a', intensity: 3.6, opacity: 0.94, freq: 19.2, phase: 2.1 },
  { x: -0.03, y: 0.39, z: 0.04, r: 0.062, h: 0.27, color: '#fef9c3', emissive: '#fef08a', intensity: 3.6, opacity: 0.94, freq: 20.5, phase: 4.5 },
] as const;

const ModernFireplace: React.FC<{
  on: boolean;
  stoneTex: THREE.CanvasTexture;
  glowTex: THREE.CanvasTexture;
}> = ({ on, stoneTex, glowTex }) => {
  const flameRefs = useRef<Array<THREE.Mesh | null>>([]);
  const emberMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const sparksRef = useRef<THREE.Points>(null);
  const fireLightRef = useRef<THREE.PointLight>(null);

  const { sparkGeo, sparkSeeds } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const posArr = new Float32Array(FIREPLACE_SPARKS * 3);
    const seeds = new Float32Array(FIREPLACE_SPARKS * 4); // [phase, speed, zBase, xBase]
    for (let i = 0; i < FIREPLACE_SPARKS; i++) {
      seeds[i * 4] = (i * 0.6180339) % 1;
      seeds[i * 4 + 1] = 0.45 + ((i * 7) % 10) * 0.045;
      seeds[i * 4 + 2] = -0.22 + ((i * 13) % 19) * 0.024;
      seeds[i * 4 + 3] = -0.08 + ((i * 11) % 9) * 0.018;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    return { sparkGeo: geo, sparkSeeds: seeds };
  }, []);

  useEffect(() => {
    return () => {
      sparkGeo.dispose();
    };
  }, [sparkGeo]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const {
      rooms: { salon },
    } = useVillaStore.getState().villaState;
    if (!salon.fireplace) {
      if (emberMatRef.current) {
        emberMatRef.current.emissiveIntensity = 0;
      }
      return;
    }

    // Multi-layered lively flame animation
    flameRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const spec = FLAME_SPECS[idx];
      const waveA = Math.sin(t * spec.freq + spec.phase);
      const waveB = Math.cos(t * (spec.freq * 1.37) + spec.phase * 1.7);
      mesh.scale.set(
        0.9 + waveB * 0.16,
        0.88 + waveA * 0.24 + waveB * 0.1,
        0.9 + waveA * 0.14
      );
      mesh.position.z = spec.z + waveB * 0.018;
      mesh.rotation.z = waveA * 0.09;
      mesh.rotation.x = waveB * 0.08;
    });

    // Pulsing glowing coal/ember bed
    if (emberMatRef.current) {
      emberMatRef.current.emissiveIntensity = 1.65 + Math.sin(t * 4.5) * 0.45;
    }

    // Rising glowing ember sparks inside firebox
    if (sparksRef.current) {
      const attr = sparkGeo.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < FIREPLACE_SPARKS; i++) {
        const phase = sparkSeeds[i * 4];
        const speed = sparkSeeds[i * 4 + 1];
        const zBase = sparkSeeds[i * 4 + 2];
        const xBase = sparkSeeds[i * 4 + 3];
        const life = (t * speed + phase) % 1;
        arr[i * 3] = xBase + Math.sin(t * 3.4 + phase * 12) * 0.035;
        arr[i * 3 + 1] = 0.28 + life * 0.76;
        arr[i * 3 + 2] = zBase + Math.cos(t * 2.8 + phase * 10) * 0.055;
      }
      attr.needsUpdate = true;
    }

    // Organic flickering orange fireplace light onto Salon floor & sofa
    if (fireLightRef.current) {
      fireLightRef.current.intensity =
        7.6 +
        Math.sin(t * 13.7) * 0.95 +
        Math.sin(t * 27.3) * 0.65 +
        (Math.random() - 0.5) * 1.15;
    }
  });

  return (
    <group position={[6.54, 0.21, -1.5]}>
      {/* Raised dark matte marble/anthracite hearth base */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.76, 0.16, 1.54]} />
        <meshStandardMaterial color="#141923" roughness={0.42} metalness={0.15} />
      </mesh>

      {/* Open recessed anthracite stone surround pillars & refractory back wall */}
      <mesh position={[0.04, 0.71, -0.56]} castShadow receiveShadow>
        <boxGeometry args={[0.62, 1.1, 0.28]} />
        <meshStandardMaterial map={stoneTex} color="#1e2430" roughness={0.68} />
      </mesh>
      <mesh position={[0.04, 0.71, 0.56]} castShadow receiveShadow>
        <boxGeometry args={[0.62, 1.1, 0.28]} />
        <meshStandardMaterial map={stoneTex} color="#1e2430" roughness={0.68} />
      </mesh>
      <mesh position={[0.27, 0.71, 0]} receiveShadow>
        <boxGeometry args={[0.16, 1.1, 0.88]} />
        <meshStandardMaterial color="#111318" roughness={0.92} />
      </mesh>

      {/* Top mantel header + brushed metal accent trim */}
      <mesh position={[0.01, 1.37, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.7, 0.22, 1.48]} />
        <meshStandardMaterial color="#1b212c" roughness={0.45} metalness={0.18} />
      </mesh>
      <mesh position={[-0.34, 1.28, 0]}>
        <boxGeometry args={[0.02, 0.028, 1.44]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.3} />
      </mesh>

      {/* Architectural chimney breast rising to ceiling */}
      <mesh position={[0.11, 2.33, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.48, 1.7, 0.96]} />
        <meshStandardMaterial map={stoneTex} color="#1c222e" roughness={0.62} />
      </mesh>
      {[-0.46, 0.46].map((rz, idx) => (
        <mesh key={idx} position={[-0.135, 2.33, rz]}>
          <boxGeometry args={[0.02, 1.7, 0.03]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.4} />
        </mesh>
      ))}

      {/* Ember / Coal Bed */}
      <mesh position={[-0.02, 0.18, 0]}>
        <boxGeometry args={[0.42, 0.04, 0.74]} />
        <meshStandardMaterial
          color={on ? '#290d0a' : '#18181b'}
          emissive={on ? '#9a3412' : '#000000'}
          emissiveIntensity={on ? 0.8 : 0}
          roughness={0.95}
        />
      </mesh>
      {[
        [-0.05, 0.205, -0.22],
        [0.02, 0.21, -0.11],
        [-0.06, 0.205, -0.02],
        [0.03, 0.215, 0.06],
        [-0.03, 0.205, 0.15],
        [0.04, 0.205, 0.24],
        [-0.01, 0.21, 0.0],
      ].map(([cx, cy, cz], idx) => (
        <mesh key={idx} position={[cx, cy, cz]} rotation={[idx * 0.6, idx * 1.1, 0]}>
          <dodecahedronGeometry args={[0.055, 0]} />
          <meshStandardMaterial
            ref={idx === 0 ? emberMatRef : undefined}
            color={on ? '#450a0a' : '#1c1917'}
            emissive={on ? '#ea580c' : '#000000'}
            emissiveIntensity={on ? 1.65 : 0}
            roughness={0.85}
          />
        </mesh>
      ))}

      {/* 4 Crossed Dark Brown Wood Logs */}
      {[
        { pos: [-0.03, 0.245, -0.1] as [number, number, number], rot: [1.32, 0.35, 0.22] as [number, number, number], c: '#3e2723' },
        { pos: [0.02, 0.255, 0.1] as [number, number, number], rot: [-1.28, -0.3, -0.18] as [number, number, number], c: '#4a2c20' },
        { pos: [0.0, 0.305, -0.03] as [number, number, number], rot: [1.18, -0.55, 0.38] as [number, number, number], c: '#3e2723' },
        { pos: [-0.02, 0.325, 0.04] as [number, number, number], rot: [-1.15, 0.48, -0.34] as [number, number, number], c: '#4a2c20' },
      ].map((log, idx) => (
        <mesh key={idx} position={log.pos} rotation={log.rot} castShadow>
          <cylinderGeometry args={[0.042, 0.048, 0.56, 8]} />
          <meshStandardMaterial
            color={log.c}
            emissive={on ? '#7c2d12' : '#000000'}
            emissiveIntensity={on ? 0.35 : 0}
            roughness={0.92}
          />
        </mesh>
      ))}

      {/* Multi-Layered Fire Tongues (hidden when off) */}
      <group visible={on}>
        {FLAME_SPECS.map((spec, idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              flameRefs.current[idx] = el;
            }}
            position={[spec.x, spec.y, spec.z]}
          >
            <coneGeometry args={[spec.r, spec.h, 8]} />
            <meshStandardMaterial
              color={spec.color}
              emissive={spec.emissive}
              emissiveIntensity={spec.intensity}
              transparent
              opacity={spec.opacity}
              roughness={0.25}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* 28 Rising Glowing Ember Sparks (1 draw call) */}
      <points ref={sparksRef} geometry={sparkGeo} visible={on}>
        <pointsMaterial
          map={glowTex}
          color="#ff9f43"
          size={0.06}
          transparent
          opacity={0.92}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          sizeAttenuation
        />
      </points>

      {/* Flickering Shadowless Warm Orange PointLight */}
      {on && (
        <pointLight
          ref={fireLightRef}
          position={[-0.44, 0.62, 0]}
          color="#ff6b1a"
          intensity={8.0}
          distance={9.5}
          decay={2}
          castShadow={false}
        />
      )}

      {/* Semi-transparent Smoked Protective Glass Front Panel + 4 Corner Metal Brackets */}
      <mesh position={[-0.27, 0.64, 0]}>
        <boxGeometry args={[0.02, 0.82, 0.86]} />
        <meshStandardMaterial
          color="#0f172a"
          transparent
          opacity={0.24}
          roughness={0.08}
          metalness={0.75}
          depthWrite={false}
        />
      </mesh>
      {[
        [-0.27, 0.25, -0.42],
        [-0.27, 0.25, 0.42],
        [-0.27, 1.03, -0.42],
        [-0.27, 1.03, 0.42],
      ].map(([bx, by, bz], idx) => (
        <mesh key={idx} position={[bx, by, bz]}>
          <boxGeometry args={[0.04, 0.04, 0.04]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
};

export const InteriorFurniture: React.FC<{ forceFullExterior?: boolean }> = ({
  forceFullExterior = false,
}) => {
  const tex = useMemo(() => getTextures(), []);
  const viewMode = useVillaStore((s) => s.viewMode);
  const activeCctv = useVillaStore((s) => s.activeCctv);
  const rooms = useVillaStore((s) => s.villaState.rooms);
  const showUpper =
    forceFullExterior || activeCctv !== 'none' || viewMode === 'exterior' || viewMode === 'upper';

  const tvScreenRef = useRef<THREE.MeshStandardMaterial>(null);
  const washerDrumRef = useRef<THREE.Group>(null);
  const dryerDrumRef = useRef<THREE.Group>(null);
  const diningPlatesRef = useRef<THREE.Group>(null);
  const guestPlateRef = useRef<THREE.Group>(null);

  // Shared materials reused across Salon, Kitchen, and Bedroom furniture
  const detailMats = useMemo(
    () => ({
      darkMetal: new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.72, roughness: 0.3 }),
      chrome: new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.88, roughness: 0.18 }),
      sofaBase: new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 }),
      sofaCushion: new THREE.MeshStandardMaterial({ color: '#3b4a5e', roughness: 0.88 }),
      pillowWarm: new THREE.MeshStandardMaterial({ color: '#e11d48', roughness: 0.85 }),
      pillowGold: new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.85 }),
      pillowTeal: new THREE.MeshStandardMaterial({ color: '#0d9488', roughness: 0.85 }),
      blanketAccent: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.92 }),
      cabinetWhite: new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.38 }),
      cabinetSeam: new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.6 }),
    }),
    []
  );

  useEffect(() => {
    return () => {
      Object.values(detailMats).forEach((m) => m.dispose());
    };
  }, [detailMats]);

  const roomsRef = useRef(rooms);
  roomsRef.current = rooms;

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const { time, rooms: liveRooms } = useVillaStore.getState().villaState;
    roomsRef.current = liveRooms;
    const snap = getRoutineSnapshot(time.hour, time.dayOfWeek);

    // Animated TV screen color/brightness when ON
    if (tvScreenRef.current) {
      if (roomsRef.current.salon.tv) {
        const hue = (t * 0.08) % 1;
        tvScreenRef.current.emissive.setHSL(hue, 0.65, 0.55);
        tvScreenRef.current.emissiveIntensity = 1.6 + Math.sin(t * 7) * 0.25;
      } else {
        tvScreenRef.current.emissive.set('#000000');
        tvScreenRef.current.emissiveIntensity = 0;
      }
    }

    // Rotating front-facing Washer & Dryer drums
    if (washerDrumRef.current && roomsRef.current.utility.washer) {
      washerDrumRef.current.rotation.z += delta * 12;
    }
    if (dryerDrumRef.current && roomsRef.current.utility.dryer) {
      dryerDrumRef.current.rotation.z -= delta * 9;
    }

    // Show 3 dining plates once Anne serves the table (+ 4th plate when Misafir dines)
    if (diningPlatesRef.current) {
      diningPlatesRef.current.visible = snap.tablePlatesVisible;
    }
    if (guestPlateRef.current) {
      guestPlateRef.current.visible = snap.tablePlatesVisible && snap.guestTablePlateVisible;
    }
  });

  return (
    <group>
      {/* ================= GROUND FLOOR FURNITURE & DEVICES (floorY = 0.21) ================= */}
      {/* --- SALON (X: 1.5..7.0, Z: -2.5..3.5) --- */}
      <group>
        {/* Area rug with contrasting border */}
        <mesh position={[4.25, 0.214, 0.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[3.7, 3.05]} />
          <meshStandardMaterial color="#1e293b" roughness={0.95} />
        </mesh>
        <mesh position={[4.25, 0.216, 0.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[3.4, 2.75]} />
          <meshStandardMaterial color="#475569" roughness={0.95} />
        </mesh>

        {/* Redesigned Modern L-Sofa: Main 3-seat sofa at Z = 1.75 facing TV (-Z) */}
        <group position={[4.25, 0.21, 1.75]}>
          {/* 4 slim metal sofa legs (no shadow) */}
          {[
            [-1.35, -0.35],
            [1.35, -0.35],
            [-1.35, 0.35],
            [1.35, 0.35],
          ].map(([lx, lz], i) => (
            <mesh key={i} position={[lx, 0.06, lz]} material={detailMats.darkMetal}>
              <cylinderGeometry args={[0.025, 0.02, 0.12, 8]} />
            </mesh>
          ))}
          {/* Main sofa deck base */}
          <mesh position={[0, 0.21, 0]} material={detailMats.sofaBase} castShadow receiveShadow>
            <boxGeometry args={[2.9, 0.18, 0.92]} />
          </mesh>
          {/* 3 Separate seat cushions (top still exact +0.44 => world Y = 0.65) */}
          {[-0.86, 0, 0.86].map((cx, i) => (
            <mesh
              key={`sc-${i}`}
              position={[cx, 0.37, -0.04]}
              material={detailMats.sofaCushion}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.83, 0.14, 0.8]} />
            </mesh>
          ))}
          {/* 3 Separate back cushions (+Z side) */}
          {[-0.86, 0, 0.86].map((cx, i) => (
            <mesh key={`bc-${i}`} position={[cx, 0.58, 0.34]} material={detailMats.sofaBase} castShadow>
              <boxGeometry args={[0.83, 0.44, 0.18]} />
            </mesh>
          ))}
          {/* Sculpted armrests */}
          <mesh position={[-1.36, 0.44, 0]} material={detailMats.sofaBase} castShadow>
            <boxGeometry args={[0.18, 0.38, 0.92]} />
          </mesh>
          <mesh position={[1.36, 0.44, 0]} material={detailMats.sofaBase} castShadow>
            <boxGeometry args={[0.18, 0.38, 0.92]} />
          </mesh>
          {/* 3 Contrasting throw pillows (tucked at back corners, no shadow) */}
          <mesh position={[-1.14, 0.54, 0.2]} rotation={[0.18, 0.28, -0.14]} material={detailMats.pillowGold}>
            <boxGeometry args={[0.24, 0.24, 0.08]} />
          </mesh>
          <mesh position={[0.02, 0.54, 0.22]} rotation={[0.15, -0.1, 0.08]} material={detailMats.pillowTeal}>
            <boxGeometry args={[0.24, 0.24, 0.08]} />
          </mesh>
          <mesh position={[1.14, 0.54, 0.2]} rotation={[0.18, -0.32, 0.14]} material={detailMats.pillowWarm}>
            <boxGeometry args={[0.24, 0.24, 0.08]} />
          </mesh>
        </group>

        {/* L-Sofa side chaise (X = 2.45, Z = 0.55) with separate cushion & throw pillow */}
        <group position={[2.45, 0.21, 0.55]}>
          {[
            [-0.36, -0.62],
            [0.36, -0.62],
            [-0.36, 0.62],
            [0.36, 0.62],
          ].map(([lx, lz], i) => (
            <mesh key={i} position={[lx, 0.06, lz]} material={detailMats.darkMetal}>
              <cylinderGeometry args={[0.025, 0.02, 0.12, 8]} />
            </mesh>
          ))}
          <mesh position={[0, 0.21, 0]} material={detailMats.sofaBase} castShadow receiveShadow>
            <boxGeometry args={[0.9, 0.18, 1.48]} />
          </mesh>
          <mesh position={[0.04, 0.37, 0]} material={detailMats.sofaCushion} castShadow receiveShadow>
            <boxGeometry args={[0.8, 0.14, 1.44]} />
          </mesh>
          <mesh position={[-0.36, 0.58, 0]} material={detailMats.sofaBase} castShadow>
            <boxGeometry args={[0.18, 0.46, 1.48]} />
          </mesh>
          <mesh position={[-0.2, 0.54, -0.45]} rotation={[0.1, 0.4, -0.18]} material={detailMats.pillowGold}>
            <boxGeometry args={[0.08, 0.24, 0.24]} />
          </mesh>
        </group>

        {/* Grounded Coffee Table with slim metal legs & cross-frame + books & vase */}
        <TableWithLegs
          pos={[4.35, 0.21, 0.25]}
          size={[1.35, 0.055, 0.85]}
          height={0.38}
          topColor="#7c4f2b"
          topTexture={tex.parquet}
          legColor="#0f172a"
          legRadius={0.018}
        />
        <mesh position={[4.35, 0.27, 0.25]} material={detailMats.darkMetal}>
          <boxGeometry args={[1.2, 0.022, 0.025]} />
        </mesh>
        {/* Decorative magazine stack & ceramic vase on coffee table (top at Y = 0.59) */}
        <mesh position={[4.05, 0.605, 0.22]}>
          <boxGeometry args={[0.28, 0.03, 0.22]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
        </mesh>
        <mesh position={[4.07, 0.625, 0.24]} rotation={[0, 0.2, 0]}>
          <boxGeometry args={[0.25, 0.02, 0.2]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.6} />
        </mesh>
        <group position={[4.6, 0.59, 0.25]}>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.055, 0.075, 0.16, 10]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.18, 0]}>
            <coneGeometry args={[0.09, 0.12, 7]} />
            <meshStandardMaterial color="#16a34a" roughness={0.8} />
          </mesh>
        </group>

        {/* 2 Framed Modern Wall Paintings & Large Corner Plant in Salon */}
        <FramedPainting
          pos={[1.605, 1.85, 0.0]}
          rotY={Math.PI / 2}
          size={[1.25, 0.78]}
          accent="#38bdf8"
          secondary="#f59e0b"
        />
        <FramedPainting
          pos={[2.45, 1.85, -2.405]}
          rotY={0}
          size={[1.05, 0.72]}
          accent="#f43f5e"
          secondary="#eab308"
        />
        <PottedPlant pos={[6.48, 0.21, 2.95]} scale={1.15} />

        {/* Modern Media Console on slim metal legs + drawers + decorative objects (bottom at 0.21) */}
        <group position={[4.3, 0.21, -2.18]}>
          {[
            [-1.0, -0.16],
            [1.0, -0.16],
            [-1.0, 0.16],
            [1.0, 0.16],
          ].map(([lx, lz], i) => (
            <mesh key={`mc-l-${i}`} position={[lx, 0.06, lz]} material={detailMats.darkMetal}>
              <cylinderGeometry args={[0.018, 0.015, 0.12, 8]} />
            </mesh>
          ))}
          <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.24, 0.36, 0.42]} />
            <meshStandardMaterial map={tex.woodDoor} color="#4e301c" roughness={0.55} />
          </mesh>
          {/* Drawer divider seams & slim chrome pulls (no shadow) */}
          {[-0.37, 0.37].map((dx, i) => (
            <mesh key={`mc-s-${i}`} position={[dx, 0.3, 0.212]} material={detailMats.darkMetal}>
              <boxGeometry args={[0.015, 0.32, 0.01]} />
            </mesh>
          ))}
          {[-0.74, 0, 0.74].map((hx, i) => (
            <mesh key={`mc-h-${i}`} position={[hx, 0.36, 0.22]} material={detailMats.chrome}>
              <boxGeometry args={[0.16, 0.018, 0.015]} />
            </mesh>
          ))}
          {/* Slim Soundbar centered & decorative vase/books on console top (Y=0.48) */}
          <mesh position={[0, 0.515, 0.04]} material={detailMats.darkMetal}>
            <boxGeometry args={[0.96, 0.065, 0.09]} />
          </mesh>
          <mesh position={[-0.84, 0.56, 0.02]} material={detailMats.cabinetWhite}>
            <cylinderGeometry args={[0.048, 0.06, 0.15, 10]} />
          </mesh>
          <mesh position={[0.82, 0.505, 0.02]} material={detailMats.pillowTeal}>
            <boxGeometry args={[0.24, 0.045, 0.18]} />
          </mesh>
        </group>

        {/* Ultra-slim TV Frame + Metallic Bottom Bezel Trim + Wall Bracket */}
        <mesh position={[4.3, 1.45, -2.38]} material={detailMats.darkMetal}>
          <boxGeometry args={[0.4, 0.25, 0.06]} />
        </mesh>
        <mesh position={[4.3, 1.45, -2.345]} material={detailMats.darkMetal} castShadow>
          <boxGeometry args={[1.76, 1.0, 0.035]} />
        </mesh>
        <mesh position={[4.3, 0.945, -2.33]} material={detailMats.chrome}>
          <boxGeometry args={[1.76, 0.022, 0.04]} />
        </mesh>
        {/* TV Screen */}
        <mesh position={[4.3, 1.455, -2.324]}>
          <planeGeometry args={[1.68, 0.92]} />
          <meshStandardMaterial
            ref={tvScreenRef}
            color={rooms.salon.tv ? '#38bdf8' : '#090d16'}
            roughness={0.2}
          />
        </mesh>

        {/* Modern Villa Fireplace flush on floor Y = 0.21 */}
        <ModernFireplace
          on={rooms.salon.fireplace}
          stoneTex={tex.stoneCladding}
          glowTex={tex.softGlow}
        />

        {/* Salon Klima flush on partition wall */}
        <AirConditionerUnit pos={[6.0, 2.75, -2.31]} on={rooms.salon.climate} />
      </group>

      {/* --- MUTFAK (X: -7.0..-2.0, Z: -1.5..3.5) --- */}
      <group>
        {/* L-Counter flush on 0.21 (height 0.90 => top y = 1.11) */}
        <mesh position={[-6.45, 0.66, 1.0]} castShadow receiveShadow>
          <boxGeometry args={[0.85, 0.9, 4.1]} />
          <meshStandardMaterial map={tex.marbleTile} color="#e2e8f0" roughness={0.4} />
        </mesh>
        <mesh position={[-4.5, 0.66, -1.03]} castShadow receiveShadow>
          <boxGeometry args={[3.2, 0.9, 0.78]} />
          <meshStandardMaterial map={tex.marbleTile} color="#e2e8f0" roughness={0.4} />
        </mesh>

        {/* Stainless Steel Kitchen Sink + Gooseneck Chrome Faucet on North Counter */}
        <group position={[-4.45, 1.112, -1.0]}>
          <mesh material={detailMats.chrome}>
            <boxGeometry args={[0.74, 0.015, 0.52]} />
          </mesh>
          <mesh position={[0, 0.01, 0]} material={detailMats.darkMetal}>
            <boxGeometry args={[0.64, 0.012, 0.42]} />
          </mesh>
          {/* Curved gooseneck faucet */}
          <mesh position={[0, 0.14, -0.22]} material={detailMats.chrome}>
            <cylinderGeometry args={[0.016, 0.02, 0.26, 8]} />
          </mesh>
          <mesh position={[0, 0.265, -0.15]} rotation={[0.45, 0, 0]} material={detailMats.chrome}>
            <cylinderGeometry args={[0.014, 0.014, 0.16, 8]} />
          </mesh>
          <mesh position={[0.07, 0.06, -0.21]} material={detailMats.chrome}>
            <boxGeometry args={[0.06, 0.018, 0.02]} />
          </mesh>
        </group>

        {/* Lower Cabinet Door Seam Lines & Brushed Chrome Handles (no shadow) */}
        {[-5.35, -4.55, -3.75].map((cx, i) => (
          <React.Fragment key={`kn-seam-${i}`}>
            <mesh position={[cx, 0.66, -0.636]} material={detailMats.cabinetSeam}>
              <boxGeometry args={[0.012, 0.82, 0.01]} />
            </mesh>
            <mesh position={[cx + 0.12, 0.92, -0.63]} material={detailMats.chrome}>
              <boxGeometry args={[0.12, 0.016, 0.015]} />
            </mesh>
          </React.Fragment>
        ))}
        {[-0.6, 0.4, 1.4, 2.3].map((cz, i) => (
          <React.Fragment key={`kw-seam-${i}`}>
            <mesh position={[-6.02, 0.66, cz]} material={detailMats.cabinetSeam}>
              <boxGeometry args={[0.01, 0.82, 0.012]} />
            </mesh>
            <mesh position={[-6.01, 0.92, cz + 0.14]} material={detailMats.chrome}>
              <boxGeometry args={[0.015, 0.016, 0.12]} />
            </mesh>
          </React.Fragment>
        ))}

        {/* Modern Upper Wall Cabinets (clear of Range Hood at Z=-0.2 and Wall Clock at Y=2.1) */}
        <group position={[-4.6, 2.86, -1.24]}>
          <mesh material={detailMats.cabinetWhite} castShadow>
            <boxGeometry args={[2.8, 0.56, 0.36]} />
          </mesh>
          {[-0.7, 0, 0.7].map((sx, i) => (
            <mesh key={`ucn-${i}`} position={[sx, 0, 0.184]} material={detailMats.cabinetSeam}>
              <boxGeometry args={[0.014, 0.54, 0.01]} />
            </mesh>
          ))}
        </group>
        <group position={[-6.78, 2.55, 1.85]}>
          <mesh material={detailMats.cabinetWhite} castShadow>
            <boxGeometry args={[0.36, 0.76, 2.15]} />
          </mesh>
          {[-0.54, 0, 0.54].map((sz, i) => (
            <mesh key={`ucw-${i}`} position={[0.184, 0, sz]} material={detailMats.cabinetSeam}>
              <boxGeometry args={[0.01, 0.74, 0.014]} />
            </mesh>
          ))}
        </group>

        {/* Fridge (Buzdolabı) flush on 0.21 & rear wall */}
        <group position={[-2.6, 1.185, -1.02]}>
          <mesh castShadow>
            <boxGeometry args={[0.88, 1.95, 0.78]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.65} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.45, 0.4]}>
            <boxGeometry args={[0.16, 0.08, 0.02]} />
            <meshStandardMaterial
              color={rooms.kitchen.fridge ? '#38bdf8' : '#334155'}
              emissive={rooms.kitchen.fridge ? '#38bdf8' : '#000000'}
              emissiveIntensity={rooms.kitchen.fridge ? 1.8 : 0}
            />
          </mesh>
        </group>

        {/* Oven (Fırın) & Glass Cooktop with Pot */}
        <group position={[-6.42, 0.66, -0.2]}>
          <mesh position={[0.42, 0, 0]}>
            <boxGeometry args={[0.04, 0.56, 0.62]} />
            <meshStandardMaterial
              color={rooms.kitchen.oven ? '#fb923c' : '#1e293b'}
              emissive={rooms.kitchen.oven ? '#f97316' : '#000000'}
              emissiveIntensity={rooms.kitchen.oven ? 2.1 : 0}
              roughness={0.2}
            />
          </mesh>
          {/* Ceramic cooktop base flush on countertop top (local Y=0.458 -> world Y=1.118) */}
          <mesh position={[0, 0.458, 0]}>
            <boxGeometry args={[0.56, 0.016, 0.68]} />
            <meshStandardMaterial color="#0f172a" roughness={0.22} metalness={0.35} />
          </mesh>
          {/* Burner rings (glow orange-red when stove/oven is active) */}
          {[-0.17, 0.17].map((bz, idx) => (
            <mesh key={idx} position={[0, 0.468, bz]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.07, 0.115, 18]} />
              <meshStandardMaterial
                color={rooms.kitchen.oven ? '#fb923c' : '#334155'}
                emissive={rooms.kitchen.oven ? '#ef4444' : '#000000'}
                emissiveIntensity={rooms.kitchen.oven ? 1.8 : 0}
              />
            </mesh>
          ))}
          {/* Stainless steel cooking pot on active front burner */}
          <group position={[0, 0.53, 0.17]}>
            <mesh>
              <cylinderGeometry args={[0.115, 0.105, 0.12, 16]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.78} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.065, 0]}>
              <cylinderGeometry args={[0.118, 0.118, 0.015, 16]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.22} />
            </mesh>
            {[-0.135, 0.135].map((hz, i) => (
              <mesh key={i} position={[0, 0.025, hz]}>
                <boxGeometry args={[0.025, 0.016, 0.04]} />
                <meshStandardMaterial color="#1e293b" roughness={0.5} />
              </mesh>
            ))}
          </group>
        </group>

        {/* Davlumbaz (Range Hood) with chimney reaching ceiling 3.40 */}
        <group position={[-6.45, 2.25, -0.2]}>
          <mesh castShadow>
            <boxGeometry args={[0.75, 0.14, 0.9]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.61, 0]}>
            <boxGeometry args={[0.32, 1.08, 0.32]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.08, 0]}>
            <boxGeometry args={[0.5, 0.02, 0.65]} />
            <meshStandardMaterial
              color={rooms.kitchen.hood ? '#fef3c7' : '#334155'}
              emissive={rooms.kitchen.hood ? '#fde68a' : '#000000'}
              emissiveIntensity={rooms.kitchen.hood ? 2.5 : 0}
            />
          </mesh>
        </group>

        {/* Bulaşık Makinesi */}
        <group position={[-6.42, 0.66, 1.2]}>
          <mesh position={[0.43, 0.25, 0]}>
            <boxGeometry args={[0.03, 0.06, 0.35]} />
            <meshStandardMaterial
              color={rooms.kitchen.dishwasher ? '#34d399' : '#334155'}
              emissive={rooms.kitchen.dishwasher ? '#10b981' : '#000000'}
              emissiveIntensity={rooms.kitchen.dishwasher ? 2.0 : 0}
            />
          </mesh>
        </group>

        {/* Grounded Dining Table with 4 Legs (top at 0.21 + 0.74 = 0.95) */}
        <TableWithLegs
          pos={[-4.2, 0.21, 1.4]}
          size={[1.5, 0.06, 1.0]}
          height={0.74}
          topColor="#8a5a36"
          topTexture={tex.parquet}
        />

        {/* 4 Proper Dining Chairs around the table */}
        <DiningChair pos={[-5.15, 0.21, 1.4]} rotY={Math.PI / 2} />
        <DiningChair pos={[-3.25, 0.21, 1.4]} rotY={-Math.PI / 2} />
        <DiningChair pos={[-4.2, 0.21, 2.15]} rotY={Math.PI} />
        <DiningChair pos={[-4.2, 0.21, 0.65]} rotY={0} />

        {/* Kitchen Wall Clock & Framed Botanical Print */}
        <group position={[-4.4, 2.1, -1.405]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.2, 0.2, 0.03, 18]} />
            <meshStandardMaterial color="#1e293b" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.018]}>
            <circleGeometry args={[0.17, 18]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.04, 0.022]}>
            <boxGeometry args={[0.015, 0.09, 0.005]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0.04, 0, 0.022]}>
            <boxGeometry args={[0.08, 0.015, 0.005]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
        </group>
        <FramedPainting
          pos={[-2.105, 1.85, 2.4]}
          rotY={-Math.PI / 2}
          size={[0.68, 0.56]}
          accent="#10b981"
          secondary="#a3e635"
        />

        {/* 3 Family Ceramic Dining Plates (placed on table during breakfast & dinner) */}
        <group ref={diningPlatesRef} visible={false}>
          {[
            [-4.68, 1.4], // Anne (West)
            [-3.72, 1.4], // Baba (East)
            [-4.2, 1.72], // Cocuk (South)
          ].map(([px, pz], idx) => (
            <group key={idx} position={[px, 0.962, pz]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.15, 0.12, 0.024, 14]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.016, 0]}>
                <cylinderGeometry args={[0.09, 0.09, 0.014, 12]} />
                <meshStandardMaterial color="#fbbf24" roughness={0.6} />
              </mesh>
            </group>
          ))}
        </group>

        {/* 4th Ceramic Plate for Misafir Cocuk (shown only when Misafir dines on Sunday) */}
        <group ref={guestPlateRef} visible={false}>
          <group position={[-4.2, 0.962, 1.08]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.15, 0.12, 0.024, 14]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.016, 0]}>
              <cylinderGeometry args={[0.09, 0.09, 0.014, 12]} />
              <meshStandardMaterial color="#fbbf24" roughness={0.6} />
            </mesh>
          </group>
        </group>
      </group>

      {/* --- MİSAFİR ODASI (X: 1.5..7.0, Z: -7.0..-2.5) --- */}
      <group>
        {/* Guest Bed flush on 0.21 (mattress top unchanged at 0.67) */}
        <mesh position={[4.8, 0.44, -5.6]} castShadow receiveShadow>
          <boxGeometry args={[1.6, 0.46, 2.0]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.8} />
        </mesh>
        {/* Folded duvet & contrasting throw blanket */}
        <mesh position={[4.8, 0.68, -5.22]} material={detailMats.sofaCushion}>
          <boxGeometry args={[1.56, 0.04, 1.15]} />
        </mesh>
        <mesh position={[4.8, 0.705, -4.82]} material={detailMats.pillowTeal}>
          <boxGeometry args={[1.58, 0.025, 0.34]} />
        </mesh>
        {/* 2 Separate Pillows at headboard */}
        <mesh position={[4.42, 0.72, -6.28]} material={detailMats.cabinetWhite}>
          <boxGeometry args={[0.62, 0.1, 0.36]} />
        </mesh>
        <mesh position={[5.18, 0.72, -6.28]} material={detailMats.cabinetWhite}>
          <boxGeometry args={[0.62, 0.1, 0.36]} />
        </mesh>
        {/* Headboard + decorative vertical trim */}
        <mesh position={[4.8, 0.69, -6.58]} castShadow>
          <boxGeometry args={[1.65, 0.96, 0.14]} />
          <meshStandardMaterial map={tex.woodDoor} color="#5c3820" roughness={0.6} />
        </mesh>
        {[-0.45, 0.45].map((hx, i) => (
          <mesh key={`ghb-${i}`} position={[4.8 + hx, 0.69, -6.505]} material={detailMats.darkMetal}>
            <boxGeometry args={[0.02, 0.88, 0.01]} />
          </mesh>
        ))}
        {/* Guest Modern Nightstand on East side (clear of guestBedSide on West side) */}
        <group position={[5.92, 0.21, -6.25]}>
          <mesh position={[0, 0.24, 0]} castShadow>
            <boxGeometry args={[0.46, 0.48, 0.42]} />
            <meshStandardMaterial map={tex.woodDoor} color="#5c3820" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.34, 0.215]} material={detailMats.chrome}>
            <boxGeometry args={[0.14, 0.016, 0.015]} />
          </mesh>
          <mesh position={[0, 0.56, 0]} material={detailMats.cabinetWhite}>
            <cylinderGeometry args={[0.1, 0.13, 0.16, 10]} />
          </mesh>
        </group>
        {/* Wardrobe flush on 0.21 & rear wall */}
        <mesh position={[2.3, 1.26, -6.54]} castShadow>
          <boxGeometry args={[1.3, 2.1, 0.65]} />
          <meshStandardMaterial map={tex.woodDoor} color="#6b4226" roughness={0.6} />
        </mesh>
        {/* Heating radiator flush on East wall */}
        <mesh position={[6.83, 0.68, -4.5]}>
          <boxGeometry args={[0.1, 0.55, 1.2]} />
          <meshStandardMaterial
            color={rooms.guest.heating ? '#fb923c' : '#cbd5e1'}
            emissive={rooms.guest.heating ? '#ea580c' : '#000000'}
            emissiveIntensity={rooms.guest.heating ? 1.1 : 0}
            roughness={0.35}
          />
        </mesh>
        {/* Guest Room Rug, Headboard Art & Corner Plant */}
        <mesh position={[4.8, 0.215, -5.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[2.3, 2.2]} />
          <meshStandardMaterial color="#64748b" roughness={0.95} />
        </mesh>
        <FramedPainting
          pos={[4.8, 1.85, -6.865]}
          rotY={0}
          size={[1.1, 0.68]}
          accent="#6366f1"
          secondary="#38bdf8"
        />
        <PottedPlant pos={[6.48, 0.21, -5.1]} scale={0.8} />
      </group>

      {/* --- TEKNİK / ÇAMAŞIR ODASI (X: -7.0..-2.0, Z: -7.0..-1.5) --- */}
      <group>
        {/* Çamaşır Makinesi (front-loading door & controls facing +Z) */}
        <group position={[-5.9, 0.66, -6.48]}>
          <mesh castShadow>
            <boxGeometry args={[0.72, 0.9, 0.72]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.35} />
          </mesh>
          {/* Front control panel strip + dial */}
          <mesh position={[0, 0.34, 0.365]}>
            <boxGeometry args={[0.66, 0.14, 0.02]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.3} />
          </mesh>
          <mesh position={[-0.18, 0.34, 0.382]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.025, 12]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0.2, 0.34, 0.38]}>
            <boxGeometry args={[0.1, 0.04, 0.01]} />
            <meshStandardMaterial
              color={rooms.utility.washer ? '#38bdf8' : '#334155'}
              emissive={rooms.utility.washer ? '#0ea5e9' : '#000000'}
              emissiveIntensity={rooms.utility.washer ? 2.2 : 0}
            />
          </mesh>
          {/* Front circular porthole bezel (torus in XY plane facing +Z) */}
          <mesh position={[0, -0.05, 0.368]}>
            <torusGeometry args={[0.21, 0.032, 10, 20]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.35} />
          </mesh>
          {/* Front glass drum disc */}
          <mesh position={[0, -0.05, 0.365]}>
            <circleGeometry args={[0.19, 18]} />
            <meshStandardMaterial
              color={rooms.utility.washer ? '#38bdf8' : '#1e293b'}
              emissive={rooms.utility.washer ? '#0ea5e9' : '#000000'}
              emissiveIntensity={rooms.utility.washer ? 1.3 : 0}
              roughness={0.2}
            />
          </mesh>
          {/* Spinning drum paddle */}
          <group ref={washerDrumRef} position={[0, -0.05, 0.372]}>
            <mesh>
              <boxGeometry args={[0.31, 0.04, 0.012]} />
              <meshStandardMaterial color="#0f172a" roughness={0.4} />
            </mesh>
            <mesh>
              <boxGeometry args={[0.04, 0.31, 0.012]} />
              <meshStandardMaterial color="#0f172a" roughness={0.4} />
            </mesh>
          </group>
        </group>

        {/* Kurutma Makinesi (front-loading door & controls facing +Z) */}
        <group position={[-4.95, 0.66, -6.48]}>
          <mesh castShadow>
            <boxGeometry args={[0.72, 0.9, 0.72]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
          </mesh>
          {/* Front control panel strip + dial */}
          <mesh position={[0, 0.34, 0.365]}>
            <boxGeometry args={[0.66, 0.14, 0.02]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.3} />
          </mesh>
          <mesh position={[-0.18, 0.34, 0.382]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.025, 12]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0.2, 0.34, 0.38]}>
            <boxGeometry args={[0.1, 0.04, 0.01]} />
            <meshStandardMaterial
              color={rooms.utility.dryer ? '#fb923c' : '#334155'}
              emissive={rooms.utility.dryer ? '#f97316' : '#000000'}
              emissiveIntensity={rooms.utility.dryer ? 2.2 : 0}
            />
          </mesh>
          {/* Front circular porthole bezel */}
          <mesh position={[0, -0.05, 0.368]}>
            <torusGeometry args={[0.21, 0.032, 10, 20]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.05, 0.365]}>
            <circleGeometry args={[0.19, 18]} />
            <meshStandardMaterial
              color={rooms.utility.dryer ? '#fb923c' : '#1e293b'}
              emissive={rooms.utility.dryer ? '#f97316' : '#000000'}
              emissiveIntensity={rooms.utility.dryer ? 1.3 : 0}
              roughness={0.2}
            />
          </mesh>
          <group ref={dryerDrumRef} position={[0, -0.05, 0.372]}>
            <mesh>
              <boxGeometry args={[0.31, 0.04, 0.012]} />
              <meshStandardMaterial color="#0f172a" roughness={0.4} />
            </mesh>
            <mesh>
              <boxGeometry args={[0.04, 0.31, 0.012]} />
              <meshStandardMaterial color="#0f172a" roughness={0.4} />
            </mesh>
          </group>
        </group>

        {/* Kombi (Wall Boiler) flush on rear wall */}
        <group position={[-3.3, 1.85, -6.69]}>
          <mesh castShadow>
            <boxGeometry args={[0.55, 0.85, 0.38]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.2, 0.2]}>
            <boxGeometry args={[0.22, 0.12, 0.02]} />
            <meshStandardMaterial
              color={rooms.utility.boiler ? '#22c55e' : '#334155'}
              emissive={rooms.utility.boiler ? '#16a34a' : '#000000'}
              emissiveIntensity={rooms.utility.boiler ? 2.0 : 0}
            />
          </mesh>
        </group>

        {/* Ana Elektrik Panosu (Main Smart Electrical Panel & Breakers) flush on West wall */}
        <group position={[-6.86, 1.65, -4.3]} rotation={[0, Math.PI / 2, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.85, 1.05, 0.12]} />
            <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.4} />
          </mesh>
          {/* Illuminated digital smart-meter screen */}
          <mesh position={[-0.18, 0.24, 0.065]}>
            <boxGeometry args={[0.28, 0.18, 0.015]} />
            <meshStandardMaterial color="#0284c7" emissive="#38bdf8" emissiveIntensity={1.6} />
          </mesh>
          {/* Breaker rows */}
          {[0.02, -0.22].map((by, ri) => (
            <mesh key={ri} position={[0.04, by, 0.065]}>
              <boxGeometry args={[0.62, 0.14, 0.015]} />
              <meshStandardMaterial color="#0f172a" roughness={0.5} />
            </mesh>
          ))}
        </group>

        {/* UPS / Inverter Unit flush on floor & West wall */}
        <group position={[-6.62, 0.66, -3.2]}>
          <mesh castShadow>
            <boxGeometry args={[0.45, 0.9, 0.52]} />
            <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.45} />
          </mesh>
          <mesh position={[0.23, 0.18, 0]}>
            <boxGeometry args={[0.015, 0.34, 0.05]} />
            <meshStandardMaterial color="#22c55e" emissive="#10b981" emissiveIntensity={1.8} />
          </mesh>
        </group>

        {/* Wall Shelves above Washer & Dryer with Detergent Bottles & Folded Towels */}
        {[-5.42].map((sx) => (
          <group key={sx}>
            <mesh position={[sx, 1.55, -6.72]} castShadow>
              <boxGeometry args={[1.65, 0.04, 0.3]} />
              <meshStandardMaterial color="#6b4226" roughness={0.55} />
            </mesh>
            <mesh position={[sx, 2.02, -6.72]} castShadow>
              <boxGeometry args={[1.65, 0.04, 0.3]} />
              <meshStandardMaterial color="#6b4226" roughness={0.55} />
            </mesh>
            {/* Detergent bottles on lower shelf */}
            {[
              { x: -5.95, c: '#0ea5e9' },
              { x: -5.75, c: '#f97316' },
              { x: -5.55, c: '#10b981' },
            ].map((b, bi) => (
              <mesh key={bi} position={[b.x, 1.71, -6.7]} castShadow>
                <cylinderGeometry args={[0.065, 0.075, 0.26, 8]} />
                <meshStandardMaterial color={b.c} roughness={0.4} />
              </mesh>
            ))}
            {/* Folded towel stack on upper shelf */}
            {['#f8fafc', '#cbd5e1', '#bae6fd'].map((tc, ti) => (
              <mesh key={ti} position={[-5.1, 2.075 + ti * 0.065, -6.72]}>
                <boxGeometry args={[0.42, 0.06, 0.24]} />
                <meshStandardMaterial color={tc} roughness={0.9} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Laundry Basket flush on 0.21 beside Dryer */}
        <group position={[-4.05, 0.21, -6.35]}>
          <mesh position={[0, 0.24, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.19, 0.48, 12]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.48, 0]}>
            <cylinderGeometry args={[0.22, 0.22, 0.04, 12]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.85} />
          </mesh>
        </group>

        {/* Foldable Ironing Board on X-legs touching 0.21 near South wall */}
        <group position={[-4.6, 0.21, -2.35]}>
          {/* Top ironing board */}
          <mesh position={[0, 0.78, 0]} castShadow>
            <boxGeometry args={[1.28, 0.04, 0.38]} />
            <meshStandardMaterial color="#93c5fd" roughness={0.75} />
          </mesh>
          {/* X-legs */}
          <mesh position={[0, 0.39, 0]} rotation={[0, 0, 0.48]}>
            <boxGeometry args={[0.04, 0.88, 0.28]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.39, 0]} rotation={[0, 0, -0.48]}>
            <boxGeometry args={[0.04, 0.88, 0.28]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
          </mesh>
          {/* Small iron resting on board */}
          <mesh position={[0.42, 0.85, 0]} castShadow>
            <boxGeometry args={[0.22, 0.1, 0.11]} />
            <meshStandardMaterial color="#1e293b" roughness={0.4} />
          </mesh>
        </group>
      </group>

      {/* --- ZEMİN BANYO / WC (X: -2.0..1.5, Z: -7.0..-3.5) --- */}
      <group>
        {/* Vanity cabinet + marble top */}
        <mesh position={[-1.3, 0.61, -6.58]} castShadow>
          <boxGeometry args={[0.98, 0.8, 0.54]} />
          <meshStandardMaterial color="#334155" roughness={0.55} />
        </mesh>
        <mesh position={[-1.3, 1.03, -6.58]} castShadow>
          <boxGeometry args={[1.02, 0.04, 0.58]} />
          <meshStandardMaterial map={tex.marbleTile} color="#f8fafc" roughness={0.25} />
        </mesh>
        {/* White ceramic vessel bowl sink (çanak lavabo), drain & chrome faucet */}
        <group position={[-1.3, 1.05, -6.55]}>
          <mesh position={[0, 0.07, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.14, 0.14, 16, 1, true]} />
            <meshStandardMaterial color="#ffffff" roughness={0.18} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.02, 14]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.032, 0]}>
            <cylinderGeometry args={[0.028, 0.028, 0.008, 10]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.15} />
          </mesh>
          {/* Chrome Faucet */}
          <mesh position={[0, 0.11, -0.22]}>
            <cylinderGeometry args={[0.018, 0.022, 0.22, 10]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.15} />
          </mesh>
          <mesh position={[0, 0.21, -0.14]} rotation={[0.2, 0, 0]}>
            <boxGeometry args={[0.026, 0.022, 0.16]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.15} />
          </mesh>
          {/* Ceramic soap dispenser */}
          <mesh position={[0.31, 0.075, -0.1]}>
            <cylinderGeometry args={[0.038, 0.042, 0.13, 10]} />
            <meshStandardMaterial color="#e0f2fe" roughness={0.3} />
          </mesh>
          <mesh position={[0.31, 0.155, -0.1]}>
            <cylinderGeometry args={[0.01, 0.01, 0.03, 8]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>

        {/* Backlit LED Mirror */}
        <mesh position={[-1.3, 1.72, -6.875]}>
          <planeGeometry args={[0.92, 1.02]} />
          <meshStandardMaterial
            color="#fff7ed"
            emissive={rooms.groundBath.light ? '#fde68a' : '#000000'}
            emissiveIntensity={rooms.groundBath.light ? 1.8 : 0}
          />
        </mesh>
        <mesh position={[-1.3, 1.72, -6.84]}>
          <boxGeometry args={[0.84, 0.94, 0.035]} />
          <meshStandardMaterial color="#e0f2fe" metalness={0.9} roughness={0.08} />
        </mesh>

        {/* Modern Toilet flush on 0.21 & rear wall */}
        <group position={[-0.25, 0.21, -6.55]}>
          <mesh position={[0, 0.2, 0.1]} castShadow>
            <cylinderGeometry args={[0.2, 0.16, 0.4, 12]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.22} />
          </mesh>
          <mesh position={[0, 0.41, 0.1]}>
            <cylinderGeometry args={[0.2, 0.2, 0.03, 12]} />
            <meshStandardMaterial color="#ffffff" roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.55, -0.18]} castShadow>
            <boxGeometry args={[0.38, 0.44, 0.18]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.22} />
          </mesh>
        </group>

        {/* Detailed Walk-In Glass Shower Enclosure (X = 0.75, Z = -6.25) */}
        <group position={[0.75, 0.21, -6.25]}>
          {/* Raised white shower tray */}
          <mesh position={[0, 0.03, 0]} receiveShadow>
            <boxGeometry args={[1.15, 0.06, 1.15]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.25} />
          </mesh>
          {/* Chrome shower floor drain */}
          <mesh position={[0, 0.062, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 0.006, 12]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.2} />
          </mesh>
          {/* Chrome shower riser pipe, thermostatic mixer & overhead rain showerhead */}
          <mesh position={[0.48, 1.05, -0.15]}>
            <cylinderGeometry args={[0.016, 0.016, 1.85, 8]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0.45, 0.95, -0.15]}>
            <boxGeometry args={[0.06, 0.06, 0.26]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0.31, 1.96, -0.15]}>
            <boxGeometry args={[0.36, 0.025, 0.025]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0.16, 1.93, -0.15]}>
            <cylinderGeometry args={[0.14, 0.14, 0.02, 16]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.15} />
          </mesh>
          {/* Two slim tempered glass walls with dark frame & chrome door handle */}
          <mesh position={[-0.56, 1.06, 0]}>
            <boxGeometry args={[0.03, 2.06, 1.14]} />
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.32} roughness={0.08} />
          </mesh>
          <mesh position={[0, 1.06, 0.56]}>
            <boxGeometry args={[1.14, 2.06, 0.03]} />
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.32} roughness={0.08} />
          </mesh>
          <mesh position={[-0.56, 2.09, 0]}>
            <boxGeometry args={[0.04, 0.04, 1.16]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 2.09, 0.56]}>
            <boxGeometry args={[1.16, 0.04, 0.04]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
          </mesh>
          {/* Chrome vertical door handle */}
          <mesh position={[-0.36, 1.05, 0.59]}>
            <cylinderGeometry args={[0.012, 0.012, 0.36, 8]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.15} />
          </mesh>
          {/* Active Shower Water Spray & Soft Steam */}
          <ShowerWaterEffect glowTex={tex.softGlow} />
        </group>

        {/* Wall-mounted Chrome Towel Rail + Folded Towel */}
        <group position={[-1.88, 1.22, -5.2]} rotation={[0, Math.PI / 2, 0]}>
          <mesh>
            <cylinderGeometry args={[0.012, 0.012, 0.55, 8]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0, -0.14, 0.03]}>
            <boxGeometry args={[0.38, 0.34, 0.05]} />
            <meshStandardMaterial color="#0ea5e9" roughness={0.92} />
          </mesh>
        </group>

        {/* Soft Bath Mats on Floor */}
        <mesh position={[-0.85, 0.216, -5.85]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[0.88, 0.54]} />
          <meshStandardMaterial color="#475569" roughness={0.95} />
        </mesh>
        <mesh position={[0.75, 0.216, -5.32]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[0.85, 0.45]} />
          <meshStandardMaterial color="#334155" roughness={0.95} />
        </mesh>
      </group>

      {/* --- GİRİŞ HOLÜ (X: -2.0..1.5, Z: -3.5..3.5) --- */}
      <group>
        <TableWithLegs
          pos={[-1.65, 0.21, 2.2]}
          size={[0.4, 0.05, 1.05]}
          height={0.78}
          topColor="#6b4226"
          topTexture={tex.woodDoor}
        />
        {/* Entry Console Mirror & Ceramic Bowl */}
        <group position={[-1.895, 1.65, 2.2]} rotation={[0, Math.PI / 2, 0]}>
          <mesh>
            <boxGeometry args={[0.78, 1.02, 0.03]} />
            <meshStandardMaterial color="#271c15" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.018]}>
            <planeGeometry args={[0.68, 0.92]} />
            <meshStandardMaterial color="#e0f2fe" metalness={0.92} roughness={0.08} />
          </mesh>
        </group>
        <mesh position={[-1.65, 1.03, 2.2]}>
          <cylinderGeometry args={[0.12, 0.07, 0.08, 12]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.3} />
        </mesh>
      </group>

      {/* ================= UPPER FLOOR FURNITURE & DEVICES (floorY = 3.61) ================= */}
      <group visible={showUpper} userData={{ cctvForceVisible: true }}>
        {/* --- EBEVEYN YATAK ODASI & BANYOSU (X: 1.5..7.0, Z: -7.0..1.0) --- */}
        {/* King bed (bottom = 3.61, mattress top = 4.14) */}
        <mesh position={[4.4, 3.875, -1.4]} castShadow receiveShadow>
          <boxGeometry args={[2.0, 0.53, 2.1]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.85} />
        </mesh>
        {/* Duvet / comforter + contrasting foot throw blanket */}
        <mesh position={[4.4, 4.15, -0.95]} castShadow>
          <boxGeometry args={[1.96, 0.05, 1.15]} />
          <meshStandardMaterial color="#475569" roughness={0.9} />
        </mesh>
        <mesh position={[4.4, 4.18, -0.54]} material={detailMats.pillowGold}>
          <boxGeometry args={[1.98, 0.025, 0.32]} />
        </mesh>
        {/* 2 Pillows at headboard end (Z = -2.06) */}
        <mesh position={[3.9, 4.19, -2.06]} material={detailMats.cabinetWhite}>
          <boxGeometry args={[0.68, 0.1, 0.4]} />
        </mesh>
        <mesh position={[4.9, 4.19, -2.06]} material={detailMats.cabinetWhite}>
          <boxGeometry args={[0.68, 0.1, 0.4]} />
        </mesh>
        {/* Headboard flush on 3.61 + decorative vertical trim */}
        <mesh position={[4.4, 4.135, -2.42]} castShadow>
          <boxGeometry args={[2.1, 1.05, 0.14]} />
          <meshStandardMaterial map={tex.woodDoor} color="#4e301c" roughness={0.55} />
        </mesh>
        {[-0.65, 0, 0.65].map((hx, i) => (
          <mesh key={`mhb-${i}`} position={[4.4 + hx, 4.14, -2.345]} material={detailMats.darkMetal}>
            <boxGeometry args={[0.022, 0.96, 0.01]} />
          </mesh>
        ))}

        {/* 2 Nightstands + Drawer Handles + Grounded Başucu Lambaları */}
        {[3.05, 5.75].map((nx, idx) => (
          <group key={idx} position={[nx, 3.61, -2.1]}>
            {/* Cabinet flush on 3.61 (top at 0.52) */}
            <mesh position={[0, 0.26, 0]} castShadow>
              <boxGeometry args={[0.5, 0.52, 0.45]} />
              <meshStandardMaterial map={tex.woodDoor} color="#5c3820" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.36, 0.228]} material={detailMats.chrome}>
              <boxGeometry args={[0.14, 0.016, 0.015]} />
            </mesh>
            <mesh position={[0, 0.16, 0.228]} material={detailMats.chrome}>
              <boxGeometry args={[0.14, 0.016, 0.015]} />
            </mesh>
            {/* Lamp base resting on 0.52 */}
            <mesh position={[0, 0.535, 0]}>
              <cylinderGeometry args={[0.09, 0.1, 0.03, 12]} />
              <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
            </mesh>
            {/* Lamp stem connecting base to shade */}
            <mesh position={[0, 0.61, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 0.14, 8]} />
              <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.25} />
            </mesh>
            {/* Lamp shade */}
            <mesh position={[0, 0.72, 0]}>
              <cylinderGeometry args={[0.13, 0.17, 0.22, 12]} />
              <meshStandardMaterial
                color={rooms.master.bedsideLamp ? '#fef08a' : '#94a3b8'}
                emissive={rooms.master.bedsideLamp ? '#facc15' : '#000000'}
                emissiveIntensity={rooms.master.bedsideLamp ? 2.2 : 0}
              />
            </mesh>
          </group>
        ))}

        {/* Master AC Unit flush on East wall */}
        <AirConditionerUnit pos={[6.77, 6.1, -1.2]} rotY={-Math.PI / 2} on={rooms.master.climate} />

        {/* Master Bedroom Rug, Wall Paintings & Corner Plant */}
        <mesh position={[4.4, 3.615, -1.35]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[2.9, 2.5]} />
          <meshStandardMaterial color="#475569" roughness={0.95} />
        </mesh>
        <FramedPainting
          pos={[6.865, 5.25, -1.4]}
          rotY={-Math.PI / 2}
          size={[1.2, 0.76]}
          accent="#f59e0b"
          secondary="#38bdf8"
        />
        <FramedPainting
          pos={[5.2, 5.25, -3.395]}
          rotY={0}
          size={[0.95, 0.65]}
          accent="#10b981"
          secondary="#eab308"
        />
        <PottedPlant pos={[6.35, 3.61, 0.35]} scale={0.85} />

        {/* En-suite Master Bathroom (Z: -7.0..-3.5) flush on 3.61 & rear wall */}
        <group>
          {/* Freestanding luxury soaking tub with chrome filler */}
          <group position={[5.6, 3.61, -5.8]}>
            <mesh position={[0, 0.3, 0]} castShadow>
              <boxGeometry args={[1.75, 0.6, 0.92]} />
              <meshStandardMaterial color="#ffffff" roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.59, 0]}>
              <boxGeometry args={[1.52, 0.04, 0.7]} />
              <meshStandardMaterial color="#0f172a" roughness={0.3} />
            </mesh>
            <mesh position={[0.76, 0.72, 0]}>
              <cylinderGeometry args={[0.025, 0.03, 0.32, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.15} />
            </mesh>
            <mesh position={[0.66, 0.87, 0]}>
              <boxGeometry args={[0.2, 0.025, 0.03]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.15} />
            </mesh>
          </group>

          {/* Master Vanity with vessel sink, chrome faucet & backlit LED mirror */}
          <mesh position={[2.8, 4.01, -6.58]} castShadow>
            <boxGeometry args={[1.4, 0.8, 0.58]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
          <mesh position={[2.8, 4.43, -6.58]} castShadow>
            <boxGeometry args={[1.44, 0.04, 0.62]} />
            <meshStandardMaterial map={tex.marbleTile} color="#f8fafc" roughness={0.25} />
          </mesh>
          <group position={[2.8, 4.45, -6.55]}>
            <mesh position={[0, 0.07, 0]} castShadow>
              <cylinderGeometry args={[0.23, 0.15, 0.14, 16, 1, true]} />
              <meshStandardMaterial color="#ffffff" roughness={0.18} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 0.02, 0]}>
              <cylinderGeometry args={[0.15, 0.15, 0.02, 14]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.11, -0.22]}>
              <cylinderGeometry args={[0.018, 0.022, 0.22, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.15} />
            </mesh>
            <mesh position={[0, 0.21, -0.14]}>
              <boxGeometry args={[0.026, 0.022, 0.16]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.15} />
            </mesh>
            <mesh position={[0.4, 0.075, -0.1]}>
              <cylinderGeometry args={[0.04, 0.042, 0.13, 10]} />
              <meshStandardMaterial color="#bae6fd" roughness={0.3} />
            </mesh>
          </group>
          <mesh position={[2.8, 5.12, -6.875]}>
            <planeGeometry args={[1.25, 1.0]} />
            <meshStandardMaterial
              color="#fff7ed"
              emissive={rooms.master.bathLight ? '#fde68a' : '#000000'}
              emissiveIntensity={rooms.master.bathLight ? 1.8 : 0}
            />
          </mesh>
          <mesh position={[2.8, 5.12, -6.84]}>
            <boxGeometry args={[1.15, 0.9, 0.035]} />
            <meshStandardMaterial color="#e0f2fe" metalness={0.9} roughness={0.08} />
          </mesh>

          {/* Chrome towel bar + folded towels & soft bath mat */}
          <group position={[1.64, 4.65, -5.2]} rotation={[0, Math.PI / 2, 0]}>
            <mesh>
              <cylinderGeometry args={[0.012, 0.012, 0.65, 8]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} />
            </mesh>
            <mesh position={[0, -0.15, 0.03]}>
              <boxGeometry args={[0.45, 0.36, 0.05]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.92} />
            </mesh>
          </group>
          <mesh position={[4.15, 3.616, -5.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[1.15, 0.65]} />
            <meshStandardMaterial color="#475569" roughness={0.95} />
          </mesh>
        </group>

        {/* --- ÇOCUK ODASI (X: -7.0..-2.0, Z: -7.0..-2.0) --- */}
        <group>
          {/* Kids Bed (bottom = 3.61, mattress top = 4.10) */}
          <mesh position={[-5.4, 3.855, -5.4]} castShadow receiveShadow>
            <boxGeometry args={[1.25, 0.49, 1.9]} />
            <meshStandardMaterial color="#60a5fa" roughness={0.75} />
          </mesh>
          {/* Folded Kids Duvet & Contrasting Blanket */}
          <mesh position={[-5.4, 4.115, -5.02]} material={detailMats.sofaCushion}>
            <boxGeometry args={[1.21, 0.035, 1.1]} />
          </mesh>
          <mesh position={[-5.4, 4.138, -4.64]} material={detailMats.pillowTeal}>
            <boxGeometry args={[1.22, 0.022, 0.32]} />
          </mesh>
          {/* Kids Bed Headboard */}
          <mesh position={[-5.4, 4.06, -6.38]} castShadow>
            <boxGeometry args={[1.32, 0.9, 0.12]} />
            <meshStandardMaterial map={tex.woodDoor} color="#5c3820" roughness={0.6} />
          </mesh>
          {/* 2 Kids Bed Pillows at Z = -6.02 */}
          <mesh position={[-5.68, 4.145, -6.02]} material={detailMats.cabinetWhite}>
            <boxGeometry args={[0.48, 0.09, 0.34]} />
          </mesh>
          <mesh position={[-5.12, 4.145, -6.02]} material={detailMats.cabinetWhite}>
            <boxGeometry args={[0.48, 0.09, 0.34]} />
          </mesh>
          {/* Kids Nightstand on West side (clear of kidsBedSide on East side) */}
          <group position={[-6.42, 3.61, -6.12]}>
            <mesh position={[0, 0.24, 0]} castShadow>
              <boxGeometry args={[0.44, 0.48, 0.4]} />
              <meshStandardMaterial map={tex.woodDoor} color="#5c3820" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.34, 0.205]} material={detailMats.chrome}>
              <boxGeometry args={[0.12, 0.015, 0.015]} />
            </mesh>
          </group>

          {/* Grounded Kids Study Desk with 4 Legs */}
          <TableWithLegs
            pos={[-3.2, 3.61, -6.3]}
            size={[1.4, 0.06, 0.65]}
            height={0.74}
            topColor="#b07c4f"
            topTexture={tex.parquet}
          />
          {/* Kids Study Chair */}
          <DiningChair
            pos={[-3.2, 3.61, -5.65]}
            rotY={Math.PI}
            seatColor="#38bdf8"
            frameColor="#334155"
          />

          {/* Playful rug */}
          <mesh position={[-4.3, 3.615, -3.8]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[1.0, 20]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.95} />
          </mesh>

          {/* Kids heating radiator flush on West wall */}
          <mesh position={[-6.83, 4.08, -3.5]}>
            <boxGeometry args={[0.1, 0.55, 1.2]} />
            <meshStandardMaterial
              color={rooms.kids.heating ? '#fb923c' : '#cbd5e1'}
              emissive={rooms.kids.heating ? '#ea580c' : '#000000'}
              emissiveIntensity={rooms.kids.heating ? 1.1 : 0}
            />
          </mesh>
        </group>

        {/* --- ÇALIŞMA ODASI / OFİS (X: -7.0..-2.0, Z: -2.0..3.5) --- */}
        <group>
          {/* Executive Desk with 4 Metal Legs & Side Drawer Pedestal (desktop top at Y = 4.35) */}
          <TableWithLegs
            pos={[-5.55, 3.61, 1.2]}
            size={[0.9, 0.06, 1.9]}
            height={0.74}
            topColor="#4e301c"
            topTexture={tex.woodDoor}
            legColor="#1e293b"
          />
          {/* Side drawer pedestal under North end of desk */}
          <mesh position={[-5.55, 3.95, 0.52]} castShadow>
            <boxGeometry args={[0.72, 0.68, 0.45]} />
            <meshStandardMaterial color="#1e293b" roughness={0.55} />
          </mesh>

          {/* Ergonomic Office Chair facing West (-Math.PI / 2) */}
          <ErgonomicOfficeChair pos={[-4.72, 3.61, 1.2]} rotY={-Math.PI / 2} />

          {/* Dual Monitors angled INWARD ergonomically toward sitter at [-4.72, 3.61, 1.2] */}
          {[
            { z: 1.53, rotY: Math.PI / 2 + 0.2, screenTex: tex.officeMonitorCode },
            { z: 0.87, rotY: Math.PI / 2 - 0.2, screenTex: tex.officeMonitorDash },
          ].map((m, idx) => (
            <group key={idx} position={[-5.72, 4.35, m.z]} rotation={[0, m.rotY, 0]}>
              {/* Stand base resting on desktop */}
              <mesh position={[0, 0.012, 0]} castShadow>
                <boxGeometry args={[0.22, 0.024, 0.18]} />
                <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
              </mesh>
              {/* Stand neck */}
              <mesh position={[0, 0.14, -0.04]} castShadow>
                <boxGeometry args={[0.045, 0.25, 0.045]} />
                <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
              </mesh>
              {/* Slim bezel housing */}
              <mesh position={[0, 0.29, 0]} castShadow>
                <boxGeometry args={[0.66, 0.39, 0.035]} />
                <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.5} />
              </mesh>
              {/* Active screen facing +Z (rotated toward chair) */}
              <mesh position={[0, 0.29, 0.02]}>
                <planeGeometry args={[0.61, 0.34]} />
                <meshStandardMaterial
                  map={rooms.office.pc ? m.screenTex : null}
                  color={rooms.office.pc ? '#ffffff' : '#090d16'}
                  emissiveMap={rooms.office.pc ? m.screenTex : null}
                  emissive={rooms.office.pc ? '#ffffff' : '#000000'}
                  emissiveIntensity={rooms.office.pc ? 0.95 : 0}
                  roughness={0.2}
                />
              </mesh>
            </group>
          ))}

          {/* Keyboard, Mousepad & Mouse resting flush on desktop Y = 4.35 */}
          <mesh position={[-5.32, 4.362, 1.26]} castShadow>
            <boxGeometry args={[0.16, 0.022, 0.44]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>
          <mesh position={[-5.32, 4.353, 0.84]}>
            <boxGeometry args={[0.24, 0.006, 0.28]} />
            <meshStandardMaterial color="#0f172a" roughness={0.9} />
          </mesh>
          <mesh position={[-5.32, 4.368, 0.84]} castShadow>
            <boxGeometry args={[0.09, 0.026, 0.06]} />
            <meshStandardMaterial color="#334155" roughness={0.4} />
          </mesh>

          {/* Floor-Standing PC Tower with LED Accent Strip (flush on floor 3.61) */}
          <group position={[-5.55, 3.86, 2.02]}>
            <mesh castShadow>
              <boxGeometry args={[0.46, 0.5, 0.23]} />
              <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.55} />
            </mesh>
            {/* Front LED accent strip */}
            <mesh position={[0.232, 0, 0.05]}>
              <boxGeometry args={[0.01, 0.4, 0.02]} />
              <meshStandardMaterial
                color={rooms.office.pc ? '#38bdf8' : '#334155'}
                emissive={rooms.office.pc ? '#0ea5e9' : '#000000'}
                emissiveIntensity={rooms.office.pc ? 2.2 : 0}
              />
            </mesh>
          </group>

          {/* Open Bookcase with colorful books, Wall Shelf & Corner Plant */}
          <OpenBookcase pos={[-6.62, 3.61, -0.8]} rotY={Math.PI / 2} />
          <WallShelfWithBooks pos={[-4.4, 5.15, -1.8]} rotY={0} />
          <PottedPlant pos={[-6.35, 3.61, 2.85]} scale={0.9} />
        </group>

        {/* --- TERAS / BALKON (X: -2.0..7.0, Z: 1.0..3.5) --- */}
        <group>
          {[2.8, 4.5].map((tx, idx) => (
            <DiningChair
              key={idx}
              pos={[tx, 3.61, 2.3]}
              rotY={0}
              seatColor="#475569"
              frameColor="#1e293b"
            />
          ))}
          <TableWithLegs
            pos={[3.65, 3.61, 2.3]}
            size={[0.55, 0.05, 0.55]}
            height={0.38}
            topColor="#1e293b"
          />
        </group>
      </group>
    </group>
  );
};
