import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getTextures } from './textures';
import { useVillaStore } from '../store/useVillaStore';
import { BASE_TIME_SPEED, getRoutineSnapshot, type DoorId } from '../config/routineSchedule';
import { LIVE_ACTORS, type ActorName } from '../config/liveActors';

interface WallSegmentProps {
  pos: [number, number, number];
  size: [number, number, number];
  texture: THREE.CanvasTexture;
  color?: string;
  emissive?: string;
  emissiveIntensity?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

const WallBox: React.FC<WallSegmentProps> = ({
  pos,
  size,
  texture,
  color = '#ffffff',
  emissive = '#000000',
  emissiveIntensity = 0,
  castShadow = true,
  receiveShadow = true,
}) => (
  <mesh position={pos} castShadow={castShadow} receiveShadow={receiveShadow}>
    <boxGeometry args={size} />
    <meshStandardMaterial
      map={texture}
      color={color}
      roughness={0.82}
      metalness={0.05}
      emissive={emissive}
      emissiveIntensity={emissiveIntensity}
    />
  </mesh>
);

interface DoorAssemblyProps {
  doorId?: DoorId;
  position: [number, number, number];
  rotationY?: number;
  width?: number;
  height?: number;
  isFrontDoor?: boolean;
}

const DoorAssembly: React.FC<DoorAssemblyProps> = ({
  doorId,
  position,
  rotationY = 0,
  width = 1.0,
  height = 2.25,
  isFrontDoor = false,
}) => {
  const tex = useMemo(() => getTextures(), []);
  const doorGroupRef = useRef<THREE.Group>(null);
  const pivotRef = useRef<THREE.Group>(null);
  const worldPosRef = useRef(new THREE.Vector3());
  const isAutoOpenRef = useRef(false);
  const clearTimerRef = useRef(1.0);
  const lastCloseAllSeqRef = useRef(-1);
  const [manualOpen, setManualOpen] = useState<boolean | null>(null);

  useFrame((_, delta) => {
    const state = useVillaStore.getState();
    const { closeAllSeq, frontDoor } = state.villaState.doors;
    const speedMult = state.isPlaying ? Math.max(1, state.timeSpeed / BASE_TIME_SPEED) : 1;
    const openDist = 1.6 + Math.min(1.4, (speedMult - 1) * 0.16);

    if (lastCloseAllSeqRef.current !== closeAllSeq) {
      lastCloseAllSeqRef.current = closeAllSeq;
      if (manualOpen !== null) setManualOpen(null);
      isAutoOpenRef.current = false;
      clearTimerRef.current = 1.0;
    }

    let targetOpen = false;
    if (isFrontDoor) {
      targetOpen = frontDoor;
    } else {
      const { hour, dayOfWeek } = state.villaState.time;
      const snap = getRoutineSnapshot(hour, dayOfWeek);

      let doorWorldX = position[0];
      let doorWorldY = position[1];
      let doorWorldZ = position[2];
      if (doorGroupRef.current) {
        doorGroupRef.current.getWorldPosition(worldPosRef.current);
        doorWorldX = worldPosRef.current.x;
        doorWorldY = worldPosRef.current.y;
        doorWorldZ = worldPosRef.current.z;
      }

      const actorEntries: Array<[ActorName, typeof snap.baba]> = [
        ['baba', snap.baba],
        ['anne', snap.anne],
        ['cocuk', snap.cocuk],
        ['misafir', snap.misafir],
        ['misafirAnne', snap.misafirAnne],
      ];
      let shouldOpen = false;
      if (doorId) {
        for (const [actorName, a] of actorEntries) {
          const live = LIVE_ACTORS[actorName];
          const vis = live ? live.visible : a.visible;
          const walking = live ? live.isWalking : a.isWalking;
          const pos = live ? live.pos : a.pos;
          if (!vis || !walking) continue;
          if (!a.activeRouteDoors.includes(doorId)) continue;
          if (Math.abs(pos[1] - doorWorldY) >= 1.2) continue;
          const dist = Math.hypot(pos[0] - doorWorldX, pos[2] - doorWorldZ);
          if (dist < openDist) {
            shouldOpen = true;
            break;
          }
        }
      }

      const isBalconyDoor = doorId === 'terraceLandingDoor' || doorId === 'terraceMasterDoor';
      const isSleepHour = hour < 7.0 || hour >= 23.8;

      if (shouldOpen) {
        isAutoOpenRef.current = true;
        clearTimerRef.current = 0;
      } else if (isBalconyDoor && isSleepHour) {
        isAutoOpenRef.current = false;
        clearTimerRef.current = 1.0;
      } else {
        clearTimerRef.current += delta * speedMult;
        if (clearTimerRef.current >= 0.35) {
          isAutoOpenRef.current = false;
        }
      }

      targetOpen = manualOpen !== null ? manualOpen : isAutoOpenRef.current;
    }

    const targetAngle = targetOpen ? Math.PI * 0.48 : 0;

    if (pivotRef.current) {
      pivotRef.current.rotation.y = THREE.MathUtils.lerp(
        pivotRef.current.rotation.y,
        targetAngle,
        Math.min(1, delta * 7.5 * speedMult)
      );
    }
  });

  const frameThickness = 0.08;
  const wallDepth = 0.22;

  return (
    <group ref={doorGroupRef} position={position} rotation={[0, rotationY, 0]}>
      {/* Left jamb */}
      <mesh position={[-width / 2 + frameThickness / 2, height / 2, 0]} castShadow>
        <boxGeometry args={[frameThickness, height, wallDepth]} />
        <meshStandardMaterial map={tex.woodDoor} color="#4e301c" roughness={0.7} />
      </mesh>
      {/* Right jamb */}
      <mesh position={[width / 2 - frameThickness / 2, height / 2, 0]} castShadow>
        <boxGeometry args={[frameThickness, height, wallDepth]} />
        <meshStandardMaterial map={tex.woodDoor} color="#4e301c" roughness={0.7} />
      </mesh>
      {/* Top header */}
      <mesh position={[0, height - frameThickness / 2, 0]} castShadow>
        <boxGeometry args={[width, frameThickness, wallDepth]} />
        <meshStandardMaterial map={tex.woodDoor} color="#4e301c" roughness={0.7} />
      </mesh>

      {/* Hinged door leaf */}
      <group
        ref={pivotRef}
        position={[-width / 2 + frameThickness, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          if (isFrontDoor) {
            useVillaStore.getState().toggleFrontDoor();
          } else {
            setManualOpen((prev) => (prev === null ? !isAutoOpenRef.current : !prev));
          }
        }}
      >
        <mesh position={[(width - frameThickness * 2) / 2, (height - frameThickness) / 2, 0]} castShadow>
          <boxGeometry args={[width - frameThickness * 2, height - frameThickness, 0.055]} />
          <meshStandardMaterial
            map={tex.woodDoor}
            color={isFrontDoor ? '#3b2416' : '#7b4f30'}
            roughness={0.55}
            metalness={0.08}
          />
        </mesh>
        {/* Metallic door handles (both sides) */}
        <mesh position={[width - frameThickness * 2 - 0.12, 1.02, 0.045]}>
          <boxGeometry args={[0.12, 0.03, 0.04]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[width - frameThickness * 2 - 0.12, 1.02, -0.045]}>
          <boxGeometry args={[0.12, 0.03, 0.04]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
        </mesh>
      </group>
    </group>
  );
};

interface WallWithDoorProps {
  doorId?: DoorId;
  start: [number, number]; // [x, z]
  end: [number, number]; // [x, z]
  baseY: number;
  wallHeight?: number;
  thickness?: number;
  doorOffset?: number; // distance along wall from start to door center
  doorWidth?: number;
  doorHeight?: number;
  texture: THREE.CanvasTexture;
  isFrontDoor?: boolean;
}

const WallWithDoor: React.FC<WallWithDoorProps> = ({
  doorId,
  start,
  end,
  baseY,
  wallHeight = 3.2,
  thickness = 0.18,
  doorOffset,
  doorWidth = 1.0,
  doorHeight = 2.25,
  texture,
  isFrontDoor = false,
}) => {
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const length = Math.hypot(dx, dz);
  const angle = Math.atan2(-dz, dx);

  if (doorOffset === undefined) {
    const cx = (start[0] + end[0]) / 2;
    const cz = (start[1] + end[1]) / 2;
    return (
      <group position={[cx, baseY, cz]} rotation={[0, angle, 0]}>
        <WallBox pos={[0, wallHeight / 2, 0]} size={[length, wallHeight, thickness]} texture={texture} />
      </group>
    );
  }

  const leftLen = Math.max(0.05, doorOffset - doorWidth / 2);
  const rightLen = Math.max(0.05, length - (doorOffset + doorWidth / 2));
  const lintelH = Math.max(0.1, wallHeight - doorHeight);

  return (
    <group position={[start[0], baseY, start[1]]} rotation={[0, angle, 0]}>
      {/* Left wall segment */}
      <WallBox
        pos={[leftLen / 2, wallHeight / 2, 0]}
        size={[leftLen, wallHeight, thickness]}
        texture={texture}
      />
      {/* Right wall segment */}
      <WallBox
        pos={[doorOffset + doorWidth / 2 + rightLen / 2, wallHeight / 2, 0]}
        size={[rightLen, wallHeight, thickness]}
        texture={texture}
      />
      {/* Lintel above door */}
      <WallBox
        pos={[doorOffset, doorHeight + lintelH / 2, 0]}
        size={[doorWidth, lintelH, thickness]}
        texture={texture}
      />
      {/* Physical Door frame & leaf */}
      <DoorAssembly
        doorId={doorId}
        position={[doorOffset, 0, 0]}
        width={doorWidth}
        height={doorHeight}
        isFrontDoor={isFrontDoor}
      />
    </group>
  );
};

const CeilingLightFixture: React.FC<{
  pos: [number, number, number];
  on: boolean;
  size?: [number, number];
}> = ({ pos, on, size = [0.7, 0.7] }) => (
  <group position={pos}>
    {/* Recessed frame */}
    <mesh>
      <boxGeometry args={[size[0] + 0.08, 0.04, size[1] + 0.08]} />
      <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
    </mesh>
    {/* Emissive LED panel (NO shadow casting!) */}
    <mesh position={[0, -0.015, 0]}>
      <boxGeometry args={[size[0], 0.025, size[1]]} />
      <meshStandardMaterial
        color={on ? '#fff7ed' : '#475569'}
        emissive={on ? '#ffedd5' : '#000000'}
        emissiveIntensity={on ? 2.6 : 0}
        roughness={0.2}
      />
    </mesh>
    {/* Subtle soft glow disc below fixture instead of heavy shadow point lights */}
    {on && (
      <mesh position={[0, -0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[Math.max(size[0], size[1]) * 1.4, 16]} />
        <meshBasicMaterial
          color="#fde68a"
          transparent
          opacity={0.14}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    )}
  </group>
);

const ExteriorWallSconce: React.FC<{
  pos: [number, number, number];
  rotY?: number;
  on: boolean;
  glowTex: THREE.CanvasTexture;
}> = ({ pos, rotY = 0, on, glowTex }) => (
  <group position={pos} rotation={[0, rotY, 0]}>
    <mesh>
      <boxGeometry args={[0.14, 0.34, 0.1]} />
      <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.7} />
    </mesh>
    {/* Up & down glowing diffusers */}
    <mesh position={[0, 0.175, 0]}>
      <boxGeometry args={[0.11, 0.02, 0.08]} />
      <meshStandardMaterial
        color={on ? '#fff6dc' : '#334155'}
        emissive={on ? '#ffd27d' : '#000000'}
        emissiveIntensity={on ? 2.2 : 0}
      />
    </mesh>
    <mesh position={[0, -0.175, 0]}>
      <boxGeometry args={[0.11, 0.02, 0.08]} />
      <meshStandardMaterial
        color={on ? '#fff6dc' : '#334155'}
        emissive={on ? '#ffd27d' : '#000000'}
        emissiveIntensity={on ? 2.2 : 0}
      />
    </mesh>
    {on && (
      <>
        {/* Soft radial light wash along wall instead of sharp cones */}
        <mesh position={[0, 0.44, 0.01]}>
          <planeGeometry args={[0.95, 1.05]} />
          <meshBasicMaterial
            map={glowTex}
            color="#ffd27d"
            transparent
            opacity={0.28}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, -0.48, 0.01]}>
          <planeGeometry args={[1.05, 1.15]} />
          <meshBasicMaterial
            map={glowTex}
            color="#ffd27d"
            transparent
            opacity={0.28}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
      </>
    )}
  </group>
);

const SmartCurtains: React.FC<{ open: boolean }> = ({ open }) => {
  const leftRef = useRef<THREE.Mesh>(null);
  const rightRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    const { isPlaying, timeSpeed } = useVillaStore.getState();
    const speedMult = isPlaying ? Math.max(1, timeSpeed / BASE_TIME_SPEED) : 1;
    const targetScaleX = open ? 0.22 : 1.0;
    const speed = Math.min(1, delta * 4.5 * speedMult);
    if (leftRef.current) {
      leftRef.current.scale.x = THREE.MathUtils.lerp(leftRef.current.scale.x, targetScaleX, speed);
      leftRef.current.position.x = THREE.MathUtils.lerp(
        leftRef.current.position.x,
        open ? 2.45 : 3.25,
        speed
      );
    }
    if (rightRef.current) {
      rightRef.current.scale.x = THREE.MathUtils.lerp(rightRef.current.scale.x, targetScaleX, speed);
      rightRef.current.position.x = THREE.MathUtils.lerp(
        rightRef.current.position.x,
        open ? 6.05 : 5.25,
        speed
      );
    }
  });

  return (
    <group>
      {/* Curtain rail */}
      <mesh position={[4.25, 3.02, 3.28]}>
        <boxGeometry args={[4.4, 0.05, 0.05]} />
        <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* Left curtain panel */}
      <mesh ref={leftRef} position={[2.45, 1.65, 3.26]}>
        <boxGeometry args={[2.05, 2.7, 0.04]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
      </mesh>
      {/* Right curtain panel */}
      <mesh ref={rightRef} position={[6.05, 1.65, 3.26]}>
        <boxGeometry args={[2.05, 2.7, 0.04]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
      </mesh>
    </group>
  );
};

export const Architecture: React.FC<{ forceFullExterior?: boolean }> = ({
  forceFullExterior = false,
}) => {
  const tex = useMemo(() => getTextures(), []);
  const viewMode = useVillaStore((s) => s.viewMode);
  const activeCctv = useVillaStore((s) => s.activeCctv);
  const rooms = useVillaStore((s) => s.villaState.rooms);
  const gardenLights = useVillaStore((s) => s.villaState.garden.lights);
  const solarActive = useVillaStore((s) => s.villaState.time.hour > 7 && s.villaState.time.hour < 19);

  const fullExterior = forceFullExterior || activeCctv !== 'none';
  const showUpper = fullExterior || viewMode === 'exterior' || viewMode === 'upper';
  const showRoof = fullExterior || viewMode === 'exterior';

  const stairMats = useMemo(
    () => ({
      metal: new THREE.MeshStandardMaterial({
        color: '#0f172a',
        metalness: 0.78,
        roughness: 0.32,
      }),
      tread: new THREE.MeshStandardMaterial({
        map: tex.parquet,
        color: '#b57b45',
        roughness: 0.48,
      }),
      glass: new THREE.MeshStandardMaterial({
        color: '#bae6fd',
        transparent: true,
        opacity: 0.26,
        roughness: 0.08,
        metalness: 0.65,
      }),
    }),
    [tex.parquet]
  );

  useEffect(() => {
    return () => {
      stairMats.metal.dispose();
      stairMats.tread.dispose();
      stairMats.glass.dispose();
    };
  }, [stairMats]);

  return (
    <group>
      {/* ================= GROUND FLOOR SLAB & ROOM FLOORS ================= */}
      {/* Concrete plinth base aligned strictly to villa footprint (Z: -7.2..3.7) */}
      <mesh position={[0, 0.1, -1.75]} receiveShadow>
        <boxGeometry args={[14.4, 0.2, 10.9]} />
        <meshStandardMaterial map={tex.stoneCladding} color="#94a3b8" roughness={0.9} />
      </mesh>
      {/* Front entry porch step aligned to doorway only */}
      <mesh position={[-0.25, 0.08, 3.85]} receiveShadow>
        <boxGeometry args={[2.2, 0.16, 0.7]} />
        <meshStandardMaterial map={tex.paverStone} color="#cbd5e1" roughness={0.8} />
      </mesh>

      {/* Salon floor (parquet) */}
      <mesh position={[4.25, 0.21, 0.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[5.5, 6.0]} />
        <meshStandardMaterial map={tex.parquet} roughness={0.6} />
      </mesh>

      {/* Misafir Odası floor (parquet) */}
      <mesh position={[4.25, 0.21, -4.75]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[5.5, 4.5]} />
        <meshStandardMaterial map={tex.parquet} roughness={0.6} />
      </mesh>

      {/* Mutfak floor (marble) */}
      <mesh position={[-4.5, 0.21, 1.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[5.0, 5.0]} />
        <meshStandardMaterial map={tex.marbleTile} roughness={0.35} />
      </mesh>

      {/* Teknik/Çamaşır Odası floor (bathTile) */}
      <mesh position={[-4.5, 0.21, -4.25]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[5.0, 5.5]} />
        <meshStandardMaterial map={tex.bathTile} roughness={0.5} />
      </mesh>

      {/* Zemin Banyo/WC floor (bathTile) */}
      <mesh position={[-0.25, 0.21, -5.25]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.5, 3.5]} />
        <meshStandardMaterial map={tex.bathTile} roughness={0.45} />
      </mesh>

      {/* Giriş Holü floor (marble) */}
      <mesh position={[-0.25, 0.21, 0.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.5, 7.0]} />
        <meshStandardMaterial map={tex.marbleTile} roughness={0.32} />
      </mesh>

      {/* ================= GROUND FLOOR EXTERIOR WALLS ================= */}
      {/* Rear wall Z = -7.0 */}
      <WallBox pos={[0, 1.8, -7.0]} size={[14.2, 3.2, 0.24]} texture={tex.stucco} />
      {/* Left wall X = -7.0 (trimmed at Z=+3.4 behind front wood column) */}
      <WallBox pos={[-7.0, 1.8, -1.8]} size={[0.24, 3.2, 10.4]} texture={tex.stucco} />
      {/* Right wall X = +7.0 (with large salon window cutout, flush [-2.40..+3.00]) */}
      <WallBox pos={[7.0, 1.8, -4.75]} size={[0.24, 3.2, 4.7]} texture={tex.stucco} />
      <WallBox pos={[7.0, 0.55, 0.3]} size={[0.24, 0.7, 5.4]} texture={tex.stucco} />
      <WallBox pos={[7.0, 3.05, 0.3]} size={[0.24, 0.7, 5.4]} texture={tex.stucco} />
      <WallBox pos={[7.03, 1.8, 3.31]} size={[0.26, 3.2, 0.62]} texture={tex.woodCladding} />
      {/* Right Salon aluminum window frame (no shadow casting) */}
      <group>
        <mesh position={[7.0, 2.68, 0.3]}>
          <boxGeometry args={[0.1, 0.05, 5.4]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[7.0, 0.92, 0.3]}>
          <boxGeometry args={[0.1, 0.05, 5.4]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[7.0, 1.8, -2.375]}>
          <boxGeometry args={[0.1, 1.8, 0.05]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[7.0, 1.8, 2.975]}>
          <boxGeometry args={[0.1, 1.8, 0.05]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[7.0, 1.8, -0.6]}>
          <boxGeometry args={[0.08, 1.8, 0.045]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[7.0, 1.8, 1.2]}>
          <boxGeometry args={[0.08, 1.8, 0.045]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
        </mesh>
      </group>
      {/* Right Salon reflective glass */}
      <mesh position={[7.0, 1.8, 0.3]}>
        <boxGeometry args={[0.05, 1.8, 5.4]} />
        <meshStandardMaterial
          color="#bae6fd"
          transparent
          opacity={0.34}
          roughness={0.08}
          metalness={0.85}
        />
      </mesh>

      {/* Front facade Z = +3.5: Kitchen window + Front entry door + Salon panoramic window */}
      {/* Kitchen front window wall */}
      <WallBox pos={[-4.5, 0.6, 3.5]} size={[3.8, 0.8, 0.24]} texture={tex.stucco} />
      <WallBox pos={[-4.5, 3.05, 3.5]} size={[3.8, 0.7, 0.24]} texture={tex.stucco} />
      <WallBox pos={[-6.7, 1.8, 3.53]} size={[0.6, 3.2, 0.24]} texture={tex.woodCladding} />
      <WallBox pos={[-2.3, 1.8, 3.53]} size={[0.6, 3.2, 0.24]} texture={tex.woodCladding} />
      <mesh position={[-4.5, 1.85, 3.5]}>
        <boxGeometry args={[3.8, 1.7, 0.05]} />
        <meshStandardMaterial color="#bae6fd" transparent opacity={0.34} roughness={0.1} metalness={0.85} />
      </mesh>

      {/* Front Entry Wall with Door at X = -0.25, Z = 3.525 */}
      <WallWithDoor
        doorId="frontDoor"
        start={[-2.0, 3.525]}
        end={[1.5, 3.525]}
        baseY={0.2}
        thickness={0.24}
        doorOffset={1.75}
        doorWidth={1.15}
        doorHeight={2.45}
        texture={tex.woodCladding}
        isFrontDoor
      />

      {/* Salon front panoramic window wall */}
      <WallBox pos={[4.25, 0.45, 3.5]} size={[4.5, 0.5, 0.24]} texture={tex.stucco} />
      <WallBox pos={[4.25, 3.15, 3.5]} size={[4.5, 0.5, 0.24]} texture={tex.stucco} />
      <WallBox pos={[1.75, 1.8, 3.53]} size={[0.5, 3.2, 0.24]} texture={tex.woodCladding} />
      <WallBox pos={[6.75, 1.8, 3.53]} size={[0.5, 3.2, 0.24]} texture={tex.woodCladding} />
      <mesh position={[4.25, 1.8, 3.5]}>
        <boxGeometry args={[4.5, 2.2, 0.05]} />
        <meshStandardMaterial color="#bae6fd" transparent opacity={0.3} roughness={0.08} metalness={0.85} />
      </mesh>
      <SmartCurtains open={rooms.salon.curtains} />

      {/* ================= GROUND FLOOR INTERIOR WALLS & DOORS ================= */}
      {/* Hall Left Wall (X = -2.0, Z = -7.0 -> +3.5) divided for Utility door (-2.5) and Kitchen door (+1.2) */}
      <WallWithDoor
        doorId="utilityDoor"
        start={[-2.0, -7.0]}
        end={[-2.0, -1.5]}
        baseY={0.2}
        doorOffset={4.5}
        doorWidth={0.95}
        texture={tex.interiorWall}
      />
      <WallWithDoor
        doorId="kitchenDoor"
        start={[-2.0, -1.5]}
        end={[-2.0, 3.5]}
        baseY={0.2}
        doorOffset={2.7}
        doorWidth={1.0}
        texture={tex.interiorWall}
      />

      {/* Hall Right Wall (X = +1.5, Z = -7.0 -> +3.5) divided for Guest door (-3.0) and Salon door (+2.0) */}
      <WallWithDoor
        doorId="guestDoor"
        start={[1.5, -7.0]}
        end={[1.5, -2.5]}
        baseY={0.2}
        doorOffset={4.0}
        doorWidth={0.95}
        texture={tex.interiorWall}
      />
      <WallWithDoor
        doorId="salonDoor"
        start={[1.5, -2.5]}
        end={[1.5, 3.5]}
        baseY={0.2}
        doorOffset={4.5}
        doorWidth={1.05}
        texture={tex.interiorWall}
      />

      {/* Partition between Kitchen and Utility (Z = -1.5, X = -7.0 -> -2.0) */}
      <WallBox pos={[-4.5, 1.8, -1.5]} size={[5.0, 3.2, 0.16]} texture={tex.interiorWall} />
      {/* Partition between Salon and Guest Room (Z = -2.5, X = +1.5 -> +7.0) */}
      <WallBox pos={[4.25, 1.8, -2.5]} size={[5.5, 3.2, 0.16]} texture={tex.interiorWall} />
      {/* Ground Bath Wall with Door (Z = -3.5, X = -2.0 -> +1.5, door at X = -0.3) */}
      <WallWithDoor
        doorId="groundBathDoor"
        start={[-2.0, -3.5]}
        end={[1.5, -3.5]}
        baseY={0.2}
        doorOffset={1.7}
        doorWidth={0.85}
        texture={tex.interiorWall}
      />

      {/* ================= MODERN VILLA STAIRCASE (exact same tread heights & slope) ================= */}
      <group>
        {/* Dual dark metal structural stringer beams */}
        {[0.46, 1.1].map((sx, idx) => (
          <mesh
            key={`str-${idx}`}
            position={[sx, 1.84, -0.7]}
            rotation={[Math.atan2(3.12, 2.8), 0, 0]}
            material={stairMats.metal}
            castShadow
          >
            <boxGeometry args={[0.09, 0.16, 4.25]} />
          </mesh>
        ))}

        {/* 13 Warm wooden floating treads (top height unchanged: yTop = 0.44 + t * 3.12) */}
        {Array.from({ length: 13 }).map((_, i) => {
          const t = i / 12;
          const y = 0.38 + t * 3.12;
          const z = 0.7 - t * 2.8;
          return (
            <mesh
              key={i}
              position={[0.78, y + 0.015, z]}
              material={stairMats.tread}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[1.14, 0.09, 0.29]} />
            </mesh>
          );
        })}

        {/* West open side: 3 slim black metal posts + glass balustrade + black handrail (no shadow) */}
        {[
          { y: 0.9, z: 0.7 },
          { y: 2.46, z: -0.7 },
          { y: 4.02, z: -2.1 },
        ].map((p, idx) => (
          <mesh key={`post-${idx}`} position={[0.21, p.y, p.z]} material={stairMats.metal}>
            <boxGeometry args={[0.045, 0.92, 0.045]} />
          </mesh>
        ))}
        <mesh
          position={[0.21, 2.34, -0.7]}
          rotation={[Math.atan2(3.12, 2.8), 0, 0]}
          material={stairMats.glass}
        >
          <boxGeometry args={[0.035, 0.86, 4.18]} />
        </mesh>
        <mesh
          position={[0.21, 2.8, -0.7]}
          rotation={[Math.atan2(3.12, 2.8), 0, 0]}
          material={stairMats.metal}
        >
          <boxGeometry args={[0.055, 0.045, 4.26]} />
        </mesh>

        {/* East wall-side slim metal handrail (no shadow) */}
        <mesh
          position={[1.34, 2.8, -0.7]}
          rotation={[Math.atan2(3.12, 2.8), 0, 0]}
          material={stairMats.metal}
        >
          <boxGeometry args={[0.045, 0.045, 4.2]} />
        </mesh>
      </group>

      {/* Ground Floor Ceiling LED Fixtures (hidden when upper floor is cut away, forced visible in CCTV) */}
      <group visible={showUpper} userData={{ cctvForceVisible: true }}>
        <CeilingLightFixture pos={[4.25, 3.36, 0.5]} on={rooms.salon.light} size={[1.1, 1.1]} />
        <CeilingLightFixture pos={[-4.5, 3.36, 1.0]} on={rooms.kitchen.light} size={[0.9, 0.9]} />
        <CeilingLightFixture pos={[4.25, 3.36, -4.75]} on={rooms.guest.light} size={[0.7, 0.7]} />
        <CeilingLightFixture pos={[-0.25, 3.36, -5.25]} on={rooms.groundBath.light} size={[0.6, 0.6]} />
        <CeilingLightFixture pos={[-0.4, 3.36, 1.5]} on={rooms.hall.light} size={[0.8, 0.8]} />
      </group>

      {/* Realistic soft warm non-shadow PointLights for each Ground Floor room */}
      {rooms.salon.light && (
        <pointLight
          position={[4.25, 2.85, 0.5]}
          color="#fff1d6"
          intensity={10.5}
          distance={11}
          decay={2}
          castShadow={false}
        />
      )}
      {rooms.kitchen.light && (
        <pointLight
          position={[-4.5, 2.85, 1.0]}
          color="#fff1d6"
          intensity={10}
          distance={10}
          decay={2}
          castShadow={false}
        />
      )}
      {rooms.guest.light && (
        <pointLight
          position={[4.25, 2.85, -4.75]}
          color="#fff1d6"
          intensity={8}
          distance={9}
          decay={2}
          castShadow={false}
        />
      )}
      {rooms.groundBath.light && (
        <pointLight
          position={[-0.25, 2.85, -5.25]}
          color="#fff1d6"
          intensity={6.5}
          distance={8}
          decay={2}
          castShadow={false}
        />
      )}
      {rooms.hall.light && (
        <pointLight
          position={[-0.25, 2.85, 0.5]}
          color="#fff1d6"
          intensity={8.5}
          distance={10}
          decay={2}
          castShadow={false}
        />
      )}

      {/* Exterior Wall Sconces (all mounted strictly on solid masonry/wood walls, NO glass!) */}
      <ExteriorWallSconce pos={[-1.4, 2.3, 3.685]} on={gardenLights} glowTex={tex.softGlow} />
      <ExteriorWallSconce pos={[0.9, 2.3, 3.685]} on={gardenLights} glowTex={tex.softGlow} />
      <ExteriorWallSconce pos={[7.19, 2.3, 3.31]} rotY={Math.PI / 2} on={gardenLights} glowTex={tex.softGlow} />
      <ExteriorWallSconce pos={[7.16, 2.3, -3.2]} rotY={Math.PI / 2} on={gardenLights} glowTex={tex.softGlow} />
      <ExteriorWallSconce pos={[-7.16, 2.3, 2.0]} rotY={-Math.PI / 2} on={gardenLights} glowTex={tex.softGlow} />
      <ExteriorWallSconce pos={[-4.5, 2.3, -7.16]} rotY={Math.PI} on={gardenLights} glowTex={tex.softGlow} />
      <ExteriorWallSconce pos={[4.5, 2.3, -7.16]} rotY={Math.PI} on={gardenLights} glowTex={tex.softGlow} />

      {/* Soft warm amber shadowless PointLights washing exterior villa facades */}
      {gardenLights && (
        <>
          <pointLight position={[-0.25, 2.3, 4.25]} color="#ffd27d" intensity={8.5} distance={10.5} decay={2} castShadow={false} />
          <pointLight position={[7.7, 2.3, 0.2]} color="#ffd27d" intensity={8} distance={10.5} decay={2} castShadow={false} />
          <pointLight position={[-7.7, 2.3, 1.5]} color="#ffd27d" intensity={7.5} distance={10} decay={2} castShadow={false} />
          <pointLight position={[0, 2.3, -7.7]} color="#ffd27d" intensity={8} distance={10.5} decay={2} castShadow={false} />
        </>
      )}

      {/* ================= UPPER FLOOR ================= */}
      <group visible={showUpper} userData={{ cctvForceVisible: true }}>
        {/* Upper Floor Structural Slabs (leaving stairwell opening at X in [0.1, 1.45], Z in [-2.3, 0.9]) */}
        {/* Left & center slab */}
        <mesh position={[-3.45, 3.5, -1.75]} receiveShadow castShadow>
          <boxGeometry args={[7.1, 0.2, 10.5]} />
          <meshStandardMaterial map={tex.stucco} roughness={0.85} />
        </mesh>
        {/* Right slab */}
        <mesh position={[4.25, 3.5, -1.75]} receiveShadow castShadow>
          <boxGeometry args={[5.5, 0.2, 10.5]} />
          <meshStandardMaterial map={tex.stucco} roughness={0.85} />
        </mesh>
        {/* Landing rear slab (behind stairwell) */}
        <mesh position={[0.8, 3.5, -4.65]} receiveShadow castShadow>
          <boxGeometry args={[1.4, 0.2, 4.7]} />
          <meshStandardMaterial map={tex.stucco} roughness={0.85} />
        </mesh>
        {/* Landing front slab (in front of stairwell) */}
        <mesh position={[0.8, 3.5, 2.2]} receiveShadow castShadow>
          <boxGeometry args={[1.4, 0.2, 2.6]} />
          <meshStandardMaterial map={tex.stucco} roughness={0.85} />
        </mesh>

        {/* Upper Floor Room Surfaces */}
        {/* Master Bedroom floor (parquet) */}
        <mesh position={[4.25, 3.61, -1.25]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[5.4, 4.5]} />
          <meshStandardMaterial map={tex.parquet} roughness={0.6} />
        </mesh>
        {/* En-suite Master Bath floor (marble) */}
        <mesh position={[4.25, 3.61, -5.25]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[5.4, 3.5]} />
          <meshStandardMaterial map={tex.marbleTile} roughness={0.35} />
        </mesh>
        {/* Kids Room floor (parquet) */}
        <mesh position={[-4.5, 3.61, -4.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[5.0, 5.0]} />
          <meshStandardMaterial map={tex.parquet} roughness={0.6} />
        </mesh>
        {/* Office floor (parquet) */}
        <mesh position={[-4.5, 3.61, 0.75]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[5.0, 5.5]} />
          <meshStandardMaterial map={tex.parquet} roughness={0.6} />
        </mesh>
        {/* Terrace/Balcony floor (paverStone) */}
        <mesh position={[2.5, 3.61, 2.25]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[9.0, 2.5]} />
          <meshStandardMaterial map={tex.paverStone} roughness={0.75} />
        </mesh>

        {/* Upper Floor Exterior Walls */}
        {/* Rear wall Z = -7.0 */}
        <WallBox pos={[0, 5.2, -7.0]} size={[14.2, 3.2, 0.24]} texture={tex.stucco} />
        {/* Left wall X = -7.0 */}
        <WallBox pos={[-7.0, 5.2, -1.8]} size={[0.24, 3.2, 10.4]} texture={tex.stucco} />
        {/* Right wall X = +7.0 (back to Z = +1.0 for terrace) */}
        <WallBox pos={[7.0, 5.2, -3.0]} size={[0.24, 3.2, 8.0]} texture={tex.stucco} />
        {/* Office front window wall Z = +3.5, X = -7.0..-2.0 */}
        <WallBox pos={[-4.5, 4.0, 3.5]} size={[3.8, 0.8, 0.24]} texture={tex.stucco} />
        <WallBox pos={[-4.5, 6.45, 3.5]} size={[3.8, 0.7, 0.24]} texture={tex.stucco} />
        <WallBox pos={[-6.7, 5.2, 3.53]} size={[0.6, 3.2, 0.24]} texture={tex.woodCladding} />
        <WallBox pos={[-2.3, 5.2, 3.53]} size={[0.6, 3.2, 0.24]} texture={tex.woodCladding} />
        <mesh position={[-4.5, 5.25, 3.5]}>
          <boxGeometry args={[3.8, 1.7, 0.05]} />
          <meshStandardMaterial color="#bae6fd" transparent opacity={0.34} roughness={0.1} metalness={0.85} />
        </mesh>

        {/* Terrace Separation Wall Z = +1.0 (from X = -2.0 to +7.0) with 2 doors (Landing + Master) */}
        <WallWithDoor
          doorId="terraceLandingDoor"
          start={[-2.0, 1.0]}
          end={[1.5, 1.0]}
          baseY={3.6}
          doorOffset={1.2}
          doorWidth={1.0}
          texture={tex.woodCladding}
        />
        <WallWithDoor
          doorId="terraceMasterDoor"
          start={[1.5, 1.0]}
          end={[7.0, 1.0]}
          baseY={3.6}
          doorOffset={2.7}
          doorWidth={1.1}
          texture={tex.woodCladding}
        />

        {/* Terrace Glass Balustrade */}
        <mesh position={[2.5, 4.15, 3.45]}>
          <boxGeometry args={[9.0, 1.05, 0.06]} />
          <meshStandardMaterial color="#93c5fd" transparent opacity={0.32} roughness={0.1} metalness={0.8} />
        </mesh>
        <mesh position={[6.97, 4.15, 2.25]}>
          <boxGeometry args={[0.06, 1.05, 2.45]} />
          <meshStandardMaterial color="#93c5fd" transparent opacity={0.32} roughness={0.1} metalness={0.8} />
        </mesh>
        {/* Top metal handrail */}
        <mesh position={[2.5, 4.68, 3.45]}>
          <boxGeometry args={[9.04, 0.06, 0.09]} />
          <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.3} />
        </mesh>

        {/* Upper Floor Interior Walls & Doors */}
        {/* Left corridor wall X = -2.0 (Kids room door at Z = -3.0, Office door at Z = -0.8) */}
        <WallWithDoor
          doorId="kidsDoor"
          start={[-2.0, -7.0]}
          end={[-2.0, -2.0]}
          baseY={3.6}
          doorOffset={4.0}
          doorWidth={0.95}
          texture={tex.interiorWall}
        />
        <WallWithDoor
          doorId="officeDoor"
          start={[-2.0, -2.0]}
          end={[-2.0, 3.5]}
          baseY={3.6}
          doorOffset={1.2}
          doorWidth={0.95}
          texture={tex.interiorWall}
        />
        {/* Kids / Office partition Z = -2.0 */}
        <WallBox pos={[-4.5, 5.2, -2.0]} size={[5.0, 3.2, 0.16]} texture={tex.interiorWall} />

        {/* Master Suite Entry Wall X = +1.5 (Z = -7.0 to +1.0, door at Z = -2.8) */}
        <WallWithDoor
          doorId="masterDoor"
          start={[1.5, -7.0]}
          end={[1.5, 1.0]}
          baseY={3.6}
          doorOffset={4.2}
          doorWidth={1.0}
          texture={tex.interiorWall}
        />
        {/* Master Bedroom / En-suite Bath partition Z = -3.5 (door at X = +3.2) */}
        <WallWithDoor
          doorId="masterBathDoor"
          start={[1.5, -3.5]}
          end={[7.0, -3.5]}
          baseY={3.6}
          doorOffset={1.7}
          doorWidth={0.85}
          texture={tex.interiorWall}
        />

        {/* Stairwell upper guard rail */}
        <mesh position={[0.1, 4.1, -0.7]}>
          <boxGeometry args={[0.04, 0.9, 3.2]} />
          <meshStandardMaterial color="#93c5fd" transparent opacity={0.35} roughness={0.1} />
        </mesh>

        {/* Upper Ceiling LED Fixtures (hidden when roof is cut away, forced visible in CCTV) */}
        <group visible={showRoof} userData={{ cctvForceVisible: true }}>
          <CeilingLightFixture pos={[4.25, 6.76, -1.25]} on={rooms.master.light} size={[0.9, 0.9]} />
          <CeilingLightFixture pos={[4.25, 6.76, -5.25]} on={rooms.master.bathLight} size={[0.7, 0.7]} />
          <CeilingLightFixture pos={[-4.5, 6.76, -4.5]} on={rooms.kids.light} size={[0.8, 0.8]} />
          <CeilingLightFixture pos={[-4.5, 6.76, 0.75]} on={rooms.office.light} size={[0.8, 0.8]} />
        </group>

        {/* Realistic soft warm non-shadow PointLights for each Upper Floor room */}
        {rooms.master.light && (
          <pointLight
            position={[4.25, 6.2, -1.25]}
            color="#fff1d6"
            intensity={10}
            distance={10}
            decay={2}
            castShadow={false}
          />
        )}
        {rooms.master.bedsideLamp && !rooms.master.light && (
          <pointLight
            position={[4.4, 4.65, -2.0]}
            color="#ffe4b5"
            intensity={5.5}
            distance={6}
            decay={2}
            castShadow={false}
          />
        )}
        {rooms.master.bathLight && (
          <pointLight
            position={[4.25, 6.2, -5.25]}
            color="#fff1d6"
            intensity={7.5}
            distance={8.5}
            decay={2}
            castShadow={false}
          />
        )}
        {rooms.kids.light && (
          <pointLight
            position={[-4.5, 6.2, -4.5]}
            color="#fff1d6"
            intensity={8.5}
            distance={9.5}
            decay={2}
            castShadow={false}
          />
        )}
        {rooms.office.light && (
          <pointLight
            position={[-4.5, 6.2, 0.75]}
            color="#fff1d6"
            intensity={9.5}
            distance={9.5}
            decay={2}
            castShadow={false}
          />
        )}
        {rooms.terrace.light && (
          <pointLight
            position={[2.5, 5.7, 2.25]}
            color="#fff1d6"
            intensity={8}
            distance={10}
            decay={2}
            castShadow={false}
          />
        )}

        {/* Terrace Wall Sconces */}
        <ExteriorWallSconce pos={[0.2, 5.4, 1.14]} on={rooms.terrace.light} glowTex={tex.softGlow} />
        <ExteriorWallSconce pos={[5.6, 5.4, 1.14]} on={rooms.terrace.light} glowTex={tex.softGlow} />
      </group>

      {/* ================= ROOF ================= */}
      <group visible={showRoof} userData={{ cctvForceVisible: true }}>
        {/* Main architectural roof slab with overhang */}
        <mesh position={[0, 6.96, -1.75]} castShadow receiveShadow>
          <boxGeometry args={[15.0, 0.32, 11.4]} />
          <meshStandardMaterial map={tex.roofTexture} roughness={0.75} />
        </mesh>
        {/* Warm wood soffit trim underneath overhang (clean gap below roof slab) */}
        <mesh position={[0, 6.77, -1.75]}>
          <boxGeometry args={[14.8, 0.05, 11.2]} />
          <meshStandardMaterial map={tex.woodCladding} roughness={0.7} />
        </mesh>
        {/* Parapet coping edges */}
        <mesh position={[0, 7.22, -7.35]} castShadow>
          <boxGeometry args={[15.0, 0.22, 0.2]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} />
        </mesh>
        <mesh position={[0, 7.22, 3.85]} castShadow>
          <boxGeometry args={[15.0, 0.22, 0.2]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} />
        </mesh>
        <mesh position={[-7.4, 7.22, -1.75]} castShadow>
          <boxGeometry args={[0.2, 0.22, 11.4]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} />
        </mesh>
        <mesh position={[7.4, 7.22, -1.75]} castShadow>
          <boxGeometry args={[0.2, 0.22, 11.4]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} />
        </mesh>
        {/* Realistic Tilted 8-Panel Rooftop Solar Array (2 rows x 4 panels, grounded on Y=7.12) */}
        {[-4.6, -2.2].map((rz, ri) => (
          <group key={`solar-row-${ri}`} position={[0, 7.12, rz]}>
            {/* Galvanized horizontal aluminum mounting rails resting flush on roof slab */}
            <mesh position={[0, 0.025, -0.45]} castShadow>
              <boxGeometry args={[10.8, 0.05, 0.07]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.025, 0.45]} castShadow>
              <boxGeometry args={[10.8, 0.05, 0.07]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.3} />
            </mesh>

            {[-4.2, -1.4, 1.4, 4.2].map((sx, ci) => (
              <group key={`solar-p-${ri}-${ci}`} position={[sx, 0, 0]}>
                {/* Rear & front angled aluminum mounting struts */}
                {[-0.85, 0.85].map((px, pi) => (
                  <React.Fragment key={`strut-${pi}`}>
                    <mesh position={[px, 0.24, -0.45]}>
                      <boxGeometry args={[0.05, 0.48, 0.05]} />
                      <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.28} />
                    </mesh>
                    <mesh position={[px, 0.06, 0.45]}>
                      <boxGeometry args={[0.05, 0.12, 0.05]} />
                      <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.28} />
                    </mesh>
                  </React.Fragment>
                ))}
                {/* Tilted South-facing Aluminum Frame + Photovoltaic Cell Grid */}
                <group position={[0, 0.27, 0]} rotation={[0.32, 0, 0]}>
                  <mesh castShadow receiveShadow>
                    <boxGeometry args={[2.35, 0.055, 1.45]} />
                    <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.25} />
                  </mesh>
                  <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[2.23, 1.33]} />
                    <meshStandardMaterial
                      map={tex.solarPanel}
                      metalness={0.65}
                      roughness={0.14}
                      emissive={solarActive ? '#1d4ed8' : '#000000'}
                      emissiveIntensity={solarActive ? 0.25 : 0}
                    />
                  </mesh>
                </group>
              </group>
            ))}
          </group>
        ))}
      </group>
    </group>
  );
};
