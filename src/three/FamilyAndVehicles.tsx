import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  BASE_TIME_SPEED,
  CONSTANT_WALK_SPEED_MPS,
  getRoutineSnapshot,
} from '../config/routineSchedule';
import {
  ACTOR_PRIORITY,
  LIVE_ACTORS,
  type ActorName,
} from '../config/liveActors';
import { POOL_BOUNDS } from '../config/villaConfig';
import { useVillaStore } from '../store/useVillaStore';

function lerpAngleShort(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

const ACTOR_NAMES: ActorName[] = ['baba', 'anne', 'cocuk', 'misafir', 'misafirAnne'];

interface AgentRuntime {
  pos: THREE.Vector3;
  renderPos: THREE.Vector3;
  targetYaw: number;
  yieldTimer: number;
  lateralOffset: number;
  wasVisible: boolean;
  isWalking: boolean;
}

function createAgentRuntime(): AgentRuntime {
  return {
    pos: new THREE.Vector3(),
    renderPos: new THREE.Vector3(),
    targetYaw: 0,
    yieldTimer: 0,
    lateralOffset: 0,
    wasVisible: false,
    isWalking: false,
  };
}

const AGENT_RUNTIME: Record<ActorName, AgentRuntime> = {
  baba: createAgentRuntime(),
  anne: createAgentRuntime(),
  cocuk: createAgentRuntime(),
  misafir: createAgentRuntime(),
  misafirAnne: createAgentRuntime(),
};

function isInNarrowPassage(p: THREE.Vector3): boolean {
  // Staircase shaft (ground to upper landing)
  if (p.x >= -0.05 && p.x <= 1.55 && p.z >= -2.5 && p.z <= 1.2) return true;
  // Interior hallways & doorway corridors
  if (p.x >= -2.15 && p.x <= 1.65 && p.z >= -3.7 && p.z <= 3.7) return true;
  // Door thresholds along interior walls X=-2.0 and X=+1.5
  if (Math.abs(p.x + 2.0) < 0.75 || Math.abs(p.x - 1.5) < 0.75) return true;
  return false;
}

function clampStairY(x: number, y: number, z: number): number {
  if (x >= 0.15 && x <= 1.4 && z >= -2.18 && z <= 0.78 && y > 0.22 && y < 3.6) {
    return THREE.MathUtils.clamp(0.44 + ((0.7 - z) / 2.8) * 3.12, 0.21, 3.61);
  }
  return y;
}

interface PersonMeshProps {
  name: ActorName;
  shirtColor: string;
  pantsColor: string;
  skinColor: string;
  scale: number;
  hasBackpack?: boolean;
}

const StylizedPerson: React.FC<PersonMeshProps> = ({
  name,
  shirtColor,
  pantsColor,
  skinColor,
  scale,
  hasBackpack = false,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const bodyGroupRef = useRef<THREE.Group>(null);
  const leftLegPivotRef = useRef<THREE.Group>(null);
  const rightLegPivotRef = useRef<THREE.Group>(null);
  const leftArmPivotRef = useRef<THREE.Group>(null);
  const rightArmPivotRef = useRef<THREE.Group>(null);
  const backpackRef = useRef<THREE.Mesh>(null);
  const carriedPlatesRef = useRef<THREE.Group>(null);

  const smoothYawRef = useRef(0);

  useFrame(({ clock }, delta) => {
    const state = useVillaStore.getState();
    const { isPlaying, timeSpeed, villaState } = state;
    const { hour, dayOfWeek } = villaState.time;
    const speedScale = isPlaying ? Math.min(4, Math.max(0.5, timeSpeed / BASE_TIME_SPEED)) : 1;
    const poolLevel = state.villaState.pool.waterLevel;
    const snap = getRoutineSnapshot(hour, dayOfWeek);
    const frame = snap[name];
    const rt = AGENT_RUNTIME[name];

    if (!rootRef.current) return;
    rootRef.current.visible = frame.visible;
    if (!frame.visible) return;

    const t = clock.getElapsedTime();
    const phase =
      name === 'baba'
        ? 0
        : name === 'anne'
          ? 2.1
          : name === 'cocuk'
            ? 4.2
            : name === 'misafirAnne'
              ? 3.1
              : 5.4;

    if (frame.isSwimming) {
      const waterY =
        -POOL_BOUNDS.basinDepth + 0.12 + (poolLevel / 100) * (POOL_BOUNDS.basinDepth - 0.22);
      const bobY = Math.sin(t * 2.4 + phase) * 0.045;
      const swimY = Math.max(-POOL_BOUNDS.basinDepth + 0.03, waterY - 1.26 * scale + bobY);
      const floatX = frame.pos[0] + Math.sin(t * 0.7 + phase) * 0.28;
      const floatZ = frame.pos[2] + Math.cos(t * 0.6 + phase) * 0.24;
      rootRef.current.position.set(floatX, swimY, floatZ);
      const targetSwimYaw = frame.rotationY + Math.sin(t * 0.65 + phase) * 0.45;
      smoothYawRef.current = lerpAngleShort(
        smoothYawRef.current,
        targetSwimYaw,
        Math.min(1, delta * 5 * speedScale)
      );
      rootRef.current.rotation.y = smoothYawRef.current;
    } else {
      rootRef.current.position.copy(rt.renderPos);
      smoothYawRef.current = lerpAngleShort(
        smoothYawRef.current,
        rt.targetYaw,
        Math.min(1, delta * 9 * speedScale)
      );
      rootRef.current.rotation.y = smoothYawRef.current;
    }

    const effectivelyWalking = rt.isWalking;

    if (backpackRef.current) {
      backpackRef.current.visible = hasBackpack && frame.showBackpack;
    }
    if (carriedPlatesRef.current) {
      carriedPlatesRef.current.visible = frame.isCarryingPlates;
    }

    const blend = Math.min(1, delta * 10 * speedScale);
    if (bodyGroupRef.current) {
      if (frame.isSleeping) {
        bodyGroupRef.current.rotation.x = THREE.MathUtils.lerp(
          bodyGroupRef.current.rotation.x,
          -Math.PI / 2,
          blend
        );
        bodyGroupRef.current.position.y = THREE.MathUtils.lerp(
          bodyGroupRef.current.position.y,
          0.12,
          blend
        );
      } else if (frame.isSwimming) {
        bodyGroupRef.current.rotation.x = THREE.MathUtils.lerp(
          bodyGroupRef.current.rotation.x,
          0.26,
          blend
        );
        bodyGroupRef.current.position.y = THREE.MathUtils.lerp(
          bodyGroupRef.current.position.y,
          0,
          blend
        );
      } else if (frame.isCooking) {
        bodyGroupRef.current.rotation.x = THREE.MathUtils.lerp(
          bodyGroupRef.current.rotation.x,
          0.06 + Math.sin(t * 2.9) * 0.025,
          blend
        );
        bodyGroupRef.current.position.y = THREE.MathUtils.lerp(
          bodyGroupRef.current.position.y,
          0,
          blend
        );
      } else if (frame.isSitting && !effectivelyWalking) {
        bodyGroupRef.current.rotation.x = THREE.MathUtils.lerp(
          bodyGroupRef.current.rotation.x,
          0,
          blend
        );
        bodyGroupRef.current.position.y = THREE.MathUtils.lerp(
          bodyGroupRef.current.position.y,
          0.44 / scale - 0.66,
          blend
        );
      } else {
        bodyGroupRef.current.rotation.x = THREE.MathUtils.lerp(
          bodyGroupRef.current.rotation.x,
          0,
          blend
        );
        const walkBounce = effectivelyWalking ? Math.abs(Math.sin(t * 8.5)) * 0.035 : 0;
        bodyGroupRef.current.position.y = THREE.MathUtils.lerp(
          bodyGroupRef.current.position.y,
          walkBounce,
          blend
        );
      }
    }

    const swing = effectivelyWalking ? Math.sin(t * 8.5) * 0.56 : 0;
    const sitBend = frame.isSitting && !effectivelyWalking ? -1.42 : 0;

    if (leftLegPivotRef.current && rightLegPivotRef.current) {
      if (frame.isSwimming) {
        const flutter = Math.sin(t * 5.5 + phase) * 0.34;
        leftLegPivotRef.current.rotation.x = 0.22 + flutter;
        rightLegPivotRef.current.rotation.x = 0.22 - flutter;
      } else if (frame.isSitting && !effectivelyWalking) {
        leftLegPivotRef.current.rotation.x = sitBend;
        rightLegPivotRef.current.rotation.x = sitBend;
      } else {
        leftLegPivotRef.current.rotation.x = swing;
        rightLegPivotRef.current.rotation.x = -swing;
      }
    }

    if (leftArmPivotRef.current && rightArmPivotRef.current) {
      if (frame.isCarryingPlates) {
        leftArmPivotRef.current.rotation.x = -1.15;
        leftArmPivotRef.current.rotation.z = 0.18;
        rightArmPivotRef.current.rotation.x = -1.15;
        rightArmPivotRef.current.rotation.z = -0.18;
      } else if (frame.isSwimming) {
        const stroke = Math.sin(t * 3.2 + phase);
        const sweep = Math.cos(t * 3.2 + phase);
        leftArmPivotRef.current.rotation.x = -1.05 + stroke * 0.48;
        leftArmPivotRef.current.rotation.z = 0.55 + sweep * 0.36;
        rightArmPivotRef.current.rotation.x = -1.05 + stroke * 0.48;
        rightArmPivotRef.current.rotation.z = -0.55 - sweep * 0.36;
      } else if (frame.isShowering && !effectivelyWalking) {
        const wash = Math.sin(t * 5.2 + phase);
        leftArmPivotRef.current.rotation.x = -1.65 + wash * 0.22;
        leftArmPivotRef.current.rotation.z = -0.25 + Math.cos(t * 4.5) * 0.12;
        rightArmPivotRef.current.rotation.x = -1.65 - wash * 0.22;
        rightArmPivotRef.current.rotation.z = 0.25 - Math.cos(t * 4.5) * 0.12;
      } else if (frame.isCooking && !effectivelyWalking) {
        // Right arm stirs/mixes over the stove; left arm steadies pot handle
        rightArmPivotRef.current.rotation.x = -1.02 + Math.sin(t * 5.8) * 0.18;
        rightArmPivotRef.current.rotation.z = -0.14 + Math.cos(t * 5.8) * 0.14;
        leftArmPivotRef.current.rotation.x = -0.88 + Math.sin(t * 2.9) * 0.08;
        leftArmPivotRef.current.rotation.z = 0.22 + Math.sin(t * 4.2) * 0.05;
      } else if (frame.isEating && !effectivelyWalking) {
        // Gentle spoon/fork cycle from table plate to mouth
        const eatCycle = (Math.sin(t * 3.8) + 1) * 0.5;
        rightArmPivotRef.current.rotation.x = -0.62 - eatCycle * 0.88;
        rightArmPivotRef.current.rotation.z = -0.16 - eatCycle * 0.12;
        leftArmPivotRef.current.rotation.x = -0.68;
        leftArmPivotRef.current.rotation.z = 0.08;
      } else if (frame.isSitting && !effectivelyWalking) {
        leftArmPivotRef.current.rotation.x = -0.58;
        leftArmPivotRef.current.rotation.z = 0.06;
        rightArmPivotRef.current.rotation.x = -0.58;
        rightArmPivotRef.current.rotation.z = -0.06;
      } else {
        leftArmPivotRef.current.rotation.x = -swing * 0.85;
        leftArmPivotRef.current.rotation.z = 0;
        rightArmPivotRef.current.rotation.x = swing * 0.85;
        rightArmPivotRef.current.rotation.z = 0;
      }
    }
  });

  return (
    <group ref={rootRef} scale={[scale, scale, scale]}>
      <group ref={bodyGroupRef}>
        {/* Head */}
        <mesh position={[0, 1.5, 0]} castShadow>
          <sphereGeometry args={[0.165, 10, 10]} />
          <meshStandardMaterial color={skinColor} roughness={0.7} />
        </mesh>
        {/* Hair cap */}
        <mesh position={[0, 1.57, -0.02]}>
          <sphereGeometry args={[0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial
            color={
              name === 'anne'
                ? '#78350f'
                : name === 'misafirAnne'
                  ? '#92400e'
                  : name === 'misafir'
                    ? '#5b21b6'
                    : '#1e293b'
            }
            roughness={0.8}
          />
        </mesh>
        {/* Torso */}
        <mesh position={[0, 1.04, 0]} castShadow>
          <boxGeometry args={[0.38, 0.58, 0.22]} />
          <meshStandardMaterial color={shirtColor} roughness={0.75} />
        </mesh>
        {/* Optional school backpack */}
        {hasBackpack && (
          <mesh ref={backpackRef} position={[0, 1.08, -0.17]} castShadow>
            <boxGeometry args={[0.28, 0.36, 0.14]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.7} />
          </mesh>
        )}

        {/* Carried stack of 3 ceramic plates (shown when Anne serves dining table) */}
        <group ref={carriedPlatesRef} position={[0, 1.04, 0.42]} visible={false}>
          {[0, 0.035, 0.07].map((py, idx) => (
            <mesh key={idx} position={[0, py, 0]} castShadow>
              <cylinderGeometry args={[0.15, 0.12, 0.024, 14]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.25} />
            </mesh>
          ))}
        </group>

        {/* Left Arm Shoulder Pivot */}
        <group ref={leftArmPivotRef} position={[-0.26, 1.28, 0]}>
          <mesh position={[0, -0.23, 0]} castShadow>
            <boxGeometry args={[0.11, 0.48, 0.11]} />
            <meshStandardMaterial color={shirtColor} roughness={0.75} />
          </mesh>
        </group>
        {/* Right Arm Shoulder Pivot */}
        <group ref={rightArmPivotRef} position={[0.26, 1.28, 0]}>
          <mesh position={[0, -0.23, 0]} castShadow>
            <boxGeometry args={[0.11, 0.48, 0.11]} />
            <meshStandardMaterial color={shirtColor} roughness={0.75} />
          </mesh>
        </group>

        {/* Left Leg Hip Pivot (feet bottom exactly at y = 0.0) */}
        <group ref={leftLegPivotRef} position={[-0.1, 0.74, 0]}>
          <mesh position={[0, -0.37, 0]} castShadow>
            <boxGeometry args={[0.15, 0.74, 0.16]} />
            <meshStandardMaterial color={pantsColor} roughness={0.8} />
          </mesh>
        </group>
        {/* Right Leg Hip Pivot */}
        <group ref={rightLegPivotRef} position={[0.1, 0.74, 0]}>
          <mesh position={[0, -0.37, 0]} castShadow>
            <boxGeometry args={[0.15, 0.74, 0.16]} />
            <meshStandardMaterial color={pantsColor} roughness={0.8} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

export const FamilyAndVehicles: React.FC = () => {
  const dadCarRef = useRef<THREE.Group>(null);
  const dadCarHeadlightsRef = useRef<THREE.MeshStandardMaterial>(null);
  const dadWheelRefs = useRef<Array<THREE.Group | null>>([]);
  const prevDadCarPosRef = useRef<{ x: number; z: number } | null>(null);
  const guestCarRef = useRef<THREE.Group>(null);
  const guestCarHeadlightsRef = useRef<THREE.MeshStandardMaterial>(null);
  const guestHazardMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const schoolBusRef = useRef<THREE.Group>(null);
  const hazardMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const carMats = useMemo(
    () => ({
      body: new THREE.MeshStandardMaterial({
        color: '#1e293b',
        metalness: 0.72,
        roughness: 0.22,
      }),
      trim: new THREE.MeshStandardMaterial({
        color: '#0f172a',
        metalness: 0.35,
        roughness: 0.55,
      }),
      glass: new THREE.MeshStandardMaterial({
        color: '#0b192c',
        metalness: 0.92,
        roughness: 0.08,
        transparent: true,
        opacity: 0.74,
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        metalness: 0.88,
        roughness: 0.2,
      }),
      tire: new THREE.MeshStandardMaterial({
        color: '#090d16',
        roughness: 0.88,
      }),
      taillight: new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#dc2626',
        emissiveIntensity: 0.55,
        roughness: 0.25,
      }),
    }),
    []
  );

  useEffect(() => {
    return () => {
      Object.values(carMats).forEach((m) => m.dispose());
    };
  }, [carMats]);

  const prevHourRef = useRef<number | null>(null);
  const prevDayRef = useRef<number | null>(null);
  const tmpTargetRef = useRef(new THREE.Vector3());

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const storeState = useVillaStore.getState();
    const { isPlaying, timeSpeed, villaState } = storeState;
    const { hour, dayOfWeek } = villaState.time;
    const snap = getRoutineSnapshot(hour, dayOfWeek);
    const t = clock.getElapsedTime();

    // Update all 5 actors with constant physical walking speed, sub-stepping & collision avoidance
    const prevHour = prevHourRef.current ?? hour;
    let rawDeltaH = hour - prevHour;
    if (rawDeltaH < -12) rawDeltaH += 24;
    if (rawDeltaH > 12) rawDeltaH -= 24;
    const absHourDiff = Math.abs(rawDeltaH);
    const wrappedJump = absHourDiff > 0.25;
    const manualScrub = !isPlaying && absHourDiff > 0.0001;
    const dayChanged = prevDayRef.current !== null && prevDayRef.current !== dayOfWeek;
    const snapReset =
      prevHourRef.current === null || wrappedJump || manualScrub || dayChanged;
    prevHourRef.current = hour;
    prevDayRef.current = dayOfWeek;

    const speedMult = isPlaying ? Math.max(0.25, timeSpeed / BASE_TIME_SPEED) : 0;

    for (const actorName of ACTOR_NAMES) {
      const frame = snap[actorName];
      const rt = AGENT_RUNTIME[actorName];
      if (!frame.visible) {
        rt.wasVisible = false;
        rt.isWalking = false;
        rt.yieldTimer = 0;
        rt.lateralOffset = 0;
        LIVE_ACTORS[actorName] = { pos: [0, 0, 0], isWalking: false, visible: false };
        continue;
      }

      if (snapReset || !rt.wasVisible || frame.isSleeping || frame.isSwimming) {
        const sy = clampStairY(frame.pos[0], frame.pos[1], frame.pos[2]);
        rt.pos.set(frame.pos[0], sy, frame.pos[2]);
        rt.renderPos.copy(rt.pos);
        rt.targetYaw = frame.rotationY;
        rt.yieldTimer = 0;
        rt.lateralOffset = 0;
        rt.wasVisible = true;
        rt.isWalking = false;
        LIVE_ACTORS[actorName] = {
          pos: [rt.renderPos.x, rt.renderPos.y, rt.renderPos.z],
          isWalking: false,
          visible: true,
        };
      }
    }

    if (isPlaying && !snapReset) {
      const subSteps = Math.min(10, Math.max(1, Math.ceil((speedMult * dt) / 0.025)));
      const subDt = dt / subSteps;

      for (let s = 1; s <= subSteps; s++) {
        const subHour = (prevHour + (rawDeltaH * s) / subSteps + 24) % 24;
        const subSnap = s === subSteps ? snap : getRoutineSnapshot(subHour, dayOfWeek);

        for (const actorName of ACTOR_NAMES) {
          const frame = subSnap[actorName];
          const rt = AGENT_RUNTIME[actorName];
          if (!frame.visible || frame.isSleeping || frame.isSwimming) continue;

          if (!rt.wasVisible) {
            const sy = clampStairY(frame.pos[0], frame.pos[1], frame.pos[2]);
            rt.pos.set(frame.pos[0], sy, frame.pos[2]);
            rt.renderPos.copy(rt.pos);
            rt.wasVisible = true;
          }

          rt.yieldTimer = Math.max(0, rt.yieldTimer - subDt * Math.min(4, speedMult));

          const target = tmpTargetRef.current.set(frame.pos[0], frame.pos[1], frame.pos[2]);
          const dx = target.x - rt.pos.x;
          const dy = target.y - rt.pos.y;
          const dz = target.z - rt.pos.z;
          const dist = Math.hypot(dx, dy, dz);
          const horizDist = Math.hypot(dx, dz);

          let lateralTarget = 0;
          const dirX = horizDist > 0.01 ? dx / horizDist : 0;
          const dirZ = horizDist > 0.01 ? dz / horizDist : 1;
          const perpX = -dirZ;
          const perpZ = dirX;

          if (dist > 0.04) {
            for (const otherName of ACTOR_NAMES) {
              if (otherName === actorName) continue;
              const otherFrame = subSnap[otherName];
              const otherRt = AGENT_RUNTIME[otherName];
              if (!otherFrame.visible || otherFrame.isSleeping || otherFrame.isSwimming) continue;
              if (Math.abs(rt.pos.y - otherRt.pos.y) >= 1.1) continue;

              const ox = otherRt.pos.x - rt.pos.x;
              const oz = otherRt.pos.z - rt.pos.z;
              const sepDist = Math.hypot(ox, oz);
              if (sepDist < 0.72) {
                const inNarrow = isInNarrowPassage(rt.pos) || isInNarrowPassage(otherRt.pos);
                if (inNarrow && ACTOR_PRIORITY[actorName] > ACTOR_PRIORITY[otherName]) {
                  rt.yieldTimer = Math.max(rt.yieldTimer, 0.65);
                } else {
                  const sideProj = ox * perpX + oz * perpZ;
                  const avoidSign =
                    Math.abs(sideProj) > 0.04
                      ? -Math.sign(sideProj)
                      : ACTOR_PRIORITY[actorName] % 2 === 0
                        ? 1
                        : -1;
                  lateralTarget += avoidSign * ((0.72 - sepDist) / 0.72) * 0.34;
                }
              }
            }
          }

          lateralTarget = THREE.MathUtils.clamp(lateralTarget, -0.35, 0.35);

          if (rt.yieldTimer <= 0 && dist > 0.004) {
            const catchUp = dist > 0.55 ? 1.08 : 1.0;
            const step = Math.min(dist, CONSTANT_WALK_SPEED_MPS * catchUp * speedMult * subDt);
            const inv = step / dist;
            rt.pos.x += dx * inv;
            rt.pos.y = clampStairY(rt.pos.x, rt.pos.y + dy * inv, rt.pos.z + dz * inv);
            rt.pos.z += dz * inv;
          }

          rt.lateralOffset = THREE.MathUtils.lerp(
            rt.lateralOffset,
            dist > 0.14 ? lateralTarget : 0,
            Math.min(1, subDt * 6 * Math.min(4, speedMult))
          );
          const rx = rt.pos.x + perpX * rt.lateralOffset;
          const rz = rt.pos.z + perpZ * rt.lateralOffset;
          const ry = clampStairY(rx, rt.pos.y, rz);
          rt.renderPos.set(rx, ry, rz);

          const movingNow =
            (frame.isWalking || dist > 0.06) &&
            rt.yieldTimer <= 0 &&
            !frame.isSleeping &&
            !frame.isSwimming &&
            !frame.isSitting &&
            !frame.isEating &&
            !frame.isCooking &&
            !frame.isShowering;

          rt.isWalking = movingNow;
          rt.targetYaw =
            horizDist > 0.06 && movingNow ? Math.atan2(dx, dz) : frame.rotationY;

          if (s === subSteps) {
            LIVE_ACTORS[actorName] = {
              pos: [rt.renderPos.x, rt.renderPos.y, rt.renderPos.z],
              isWalking: rt.isWalking,
              visible: true,
            };
          }
        }
      }
    }

    // Update Dad's Car & Spin Wheels
    if (dadCarRef.current) {
      dadCarRef.current.visible = snap.dadCar.visible;
      if (snap.dadCar.visible) {
        dadCarRef.current.position.set(...snap.dadCar.pos);
        dadCarRef.current.rotation.y = snap.dadCar.rotationY;
        const prevPos = prevDadCarPosRef.current;
        if (prevPos) {
          const dx = snap.dadCar.pos[0] - prevPos.x;
          const dz = snap.dadCar.pos[2] - prevPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.0005 && dist < 5) {
            const fwdDot =
              dx * Math.sin(snap.dadCar.rotationY) + dz * Math.cos(snap.dadCar.rotationY);
            const rotDelta = fwdDot / 0.34;
            dadWheelRefs.current.forEach((w) => {
              if (w) w.rotation.x += rotDelta;
            });
          }
        }
        prevDadCarPosRef.current = { x: snap.dadCar.pos[0], z: snap.dadCar.pos[2] };
      } else {
        prevDadCarPosRef.current = null;
      }
    }
    if (dadCarHeadlightsRef.current) {
      dadCarHeadlightsRef.current.emissiveIntensity = snap.dadCar.headlightsOn ? 2.6 : 0.12;
    }
    carMats.taillight.emissiveIntensity = snap.dadCar.headlightsOn ? 2.4 : 0.45;

    // Update Guest Family Car
    if (guestCarRef.current) {
      guestCarRef.current.visible = snap.guestCar.visible;
      if (snap.guestCar.visible) {
        guestCarRef.current.position.set(...snap.guestCar.pos);
        guestCarRef.current.rotation.y = snap.guestCar.rotationY;
      }
    }
    if (guestCarHeadlightsRef.current) {
      guestCarHeadlightsRef.current.emissiveIntensity = snap.guestCar.headlightsOn ? 2.4 : 0;
    }
    if (guestHazardMatRef.current) {
      const gBlink = snap.guestCar.hazardsOn && Math.sin(t * 7) > 0;
      guestHazardMatRef.current.emissiveIntensity = gBlink ? 2.8 : 0.1;
    }

    // Update Yellow School Bus
    if (schoolBusRef.current) {
      schoolBusRef.current.visible = snap.schoolBus.visible;
      if (snap.schoolBus.visible) {
        schoolBusRef.current.position.set(...snap.schoolBus.pos);
        schoolBusRef.current.rotation.y = snap.schoolBus.rotationY;
      }
    }
    if (hazardMatRef.current) {
      const blink = snap.schoolBus.hazardsOn && Math.sin(t * 7) > 0;
      hazardMatRef.current.emissiveIntensity = blink ? 3.2 : 0.1;
    }
  });

  return (
    <group>
      {/* 3 Family Characters */}
      <StylizedPerson
        name="baba"
        shirtColor="#1d4ed8"
        pantsColor="#1e293b"
        skinColor="#f1c29d"
        scale={1.0}
      />
      <StylizedPerson
        name="anne"
        shirtColor="#e11d48"
        pantsColor="#334155"
        skinColor="#f5cfb0"
        scale={0.94}
      />
      <StylizedPerson
        name="cocuk"
        shirtColor="#10b981"
        pantsColor="#1e3a8a"
        skinColor="#f5cfb0"
        scale={0.74}
        hasBackpack
      />
      <StylizedPerson
        name="misafir"
        shirtColor="#8b5cf6"
        pantsColor="#0f172a"
        skinColor="#f3c6a5"
        scale={0.76}
      />
      <StylizedPerson
        name="misafirAnne"
        shirtColor="#0d9488"
        pantsColor="#1e293b"
        skinColor="#f3c6a5"
        scale={0.93}
      />

      {/* Dad's 3D Modern Sculpted SUV/Sedan */}
      <group ref={dadCarRef} position={[-10.0, 0, -1.2]}>
        {/* Main sculpted lower body */}
        <mesh position={[0, 0.56, 0]} material={carMats.body} castShadow receiveShadow>
          <boxGeometry args={[1.88, 0.56, 4.35]} />
        </mesh>
        {/* Lower aerodynamic dark bumpers & side skirts */}
        <mesh position={[0, 0.31, 0]} material={carMats.trim}>
          <boxGeometry args={[1.92, 0.14, 4.44]} />
        </mesh>
        {/* Gently sloped front hood */}
        <mesh position={[0, 0.82, 1.38]} rotation={[0.08, 0, 0]} material={carMats.body}>
          <boxGeometry args={[1.76, 0.14, 1.45]} />
        </mesh>
        {/* Sculpted cabin shell */}
        <mesh position={[0, 1.14, -0.26]} material={carMats.body} castShadow>
          <boxGeometry args={[1.64, 0.52, 2.25]} />
        </mesh>
        {/* Slim silver roof rails (no shadow) */}
        {[-0.68, 0.68].map((rx, ri) => (
          <mesh key={`rail-${ri}`} position={[rx, 1.42, -0.28]} material={carMats.chrome}>
            <boxGeometry args={[0.045, 0.035, 1.85]} />
          </mesh>
        ))}
        {/* Sloped front & rear reflective dark glass */}
        <mesh position={[0, 1.11, 0.94]} rotation={[-0.48, 0, 0]} material={carMats.glass}>
          <boxGeometry args={[1.52, 0.52, 0.04]} />
        </mesh>
        <mesh position={[0, 1.11, -1.46]} rotation={[0.45, 0, 0]} material={carMats.glass}>
          <boxGeometry args={[1.5, 0.5, 0.04]} />
        </mesh>
        {/* Reflective side windows + dark B-pillars */}
        {[-0.825, 0.825].map((sx, si) => (
          <React.Fragment key={`win-${si}`}>
            <mesh position={[sx, 1.13, -0.24]} material={carMats.glass}>
              <boxGeometry args={[0.03, 0.4, 1.95]} />
            </mesh>
            <mesh position={[sx * 1.005, 1.13, -0.18]} material={carMats.trim}>
              <boxGeometry args={[0.035, 0.42, 0.1]} />
            </mesh>
          </React.Fragment>
        ))}
        {/* Side wing mirrors */}
        {[-1.02, 1.02].map((mx, mi) => (
          <mesh key={`mir-${mi}`} position={[mx, 0.9, 0.65]} material={carMats.trim}>
            <boxGeometry args={[0.16, 0.11, 0.14]} />
          </mesh>
        ))}
        {/* Front grille + 2 slim chrome horizontal slats */}
        <mesh position={[0, 0.52, 2.2]} material={carMats.trim}>
          <boxGeometry args={[0.92, 0.28, 0.05]} />
        </mesh>
        {[0.47, 0.56].map((gy, gi) => (
          <mesh key={`gr-${gi}`} position={[0, gy, 2.23]} material={carMats.chrome}>
            <boxGeometry args={[0.84, 0.025, 0.02]} />
          </mesh>
        ))}
        {/* Bright emissive front LED headlights */}
        {[-0.68, 0.68].map((lx, li) => (
          <mesh key={`hl-${li}`} position={[lx, 0.62, 2.2]}>
            <boxGeometry args={[0.32, 0.11, 0.05]} />
            <meshStandardMaterial
              ref={li === 0 ? dadCarHeadlightsRef : undefined}
              color="#fef9c3"
              emissive="#fef08a"
              emissiveIntensity={0.12}
            />
          </mesh>
        ))}
        {/* Sleek rear LED taillight bar */}
        <mesh position={[0, 0.66, -2.21]} material={carMats.taillight}>
          <boxGeometry args={[1.66, 0.08, 0.04]} />
        </mesh>
        {/* 4 Wheel arches */}
        {[
          [-0.93, 1.35],
          [0.93, 1.35],
          [-0.93, -1.35],
          [0.93, -1.35],
        ].map(([ax, az], ai) => (
          <mesh
            key={`arch-${ai}`}
            position={[ax, 0.34, az]}
            rotation={[0, Math.PI / 2, 0]}
            material={carMats.trim}
          >
            <torusGeometry args={[0.41, 0.055, 6, 12, Math.PI]} />
          </mesh>
        ))}
        {/* 4 Spinning Wheels with detailed metallic rims (no shadow on rim details) */}
        {[
          [-0.92, 1.35],
          [0.92, 1.35],
          [-0.92, -1.35],
          [0.92, -1.35],
        ].map(([wx, wz], wi) => (
          <group
            key={`wh-${wi}`}
            ref={(el) => {
              dadWheelRefs.current[wi] = el;
            }}
            position={[wx, 0.34, wz]}
          >
            <mesh rotation={[0, 0, Math.PI / 2]} material={carMats.tire} castShadow>
              <cylinderGeometry args={[0.34, 0.34, 0.22, 14]} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]} material={carMats.chrome}>
              <cylinderGeometry args={[0.2, 0.2, 0.23, 12]} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]} material={carMats.trim}>
              <cylinderGeometry args={[0.07, 0.07, 0.245, 8]} />
            </mesh>
            {[0, Math.PI / 3, (Math.PI * 2) / 3].map((ang, si) => (
              <mesh key={si} rotation={[ang, 0, 0]} material={carMats.trim}>
                <boxGeometry args={[0.24, 0.03, 0.36]} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Guest Family Burgundy Crossover SUV (arrives Sat evening & Sun afternoon) */}
      <group ref={guestCarRef} visible={false}>
        <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.88, 0.6, 4.2]} />
          <meshStandardMaterial color="#881337" metalness={0.55} roughness={0.28} />
        </mesh>
        <mesh position={[0, 1.1, -0.22]} castShadow>
          <boxGeometry args={[1.62, 0.52, 2.25]} />
          <meshStandardMaterial color="#4c0519" roughness={0.25} metalness={0.55} />
        </mesh>
        {/* Silver roof rails */}
        {[-0.65, 0.65].map((rx, ri) => (
          <mesh key={ri} position={[rx, 1.38, -0.22]}>
            <boxGeometry args={[0.05, 0.04, 1.9]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
          </mesh>
        ))}
        {/* Windshield */}
        <mesh position={[0, 1.1, 0.92]} rotation={[-0.26, 0, 0]}>
          <planeGeometry args={[1.48, 0.46]} />
          <meshStandardMaterial color="#93c5fd" transparent opacity={0.45} metalness={0.8} roughness={0.1} />
        </mesh>
        {/* Wheels with metallic rims */}
        {[
          [-0.9, 1.3],
          [0.9, 1.3],
          [-0.9, -1.3],
          [0.9, -1.3],
        ].map(([wx, wz], wi) => (
          <group key={wi} position={[wx, 0.34, wz]} rotation={[0, 0, Math.PI / 2]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.34, 0.34, 0.22, 12]} />
              <meshStandardMaterial color="#090d16" roughness={0.85} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.19, 0.19, 0.24, 10]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.25} />
            </mesh>
          </group>
        ))}
        {/* Headlights & Amber Hazard Signals */}
        {[-0.64, 0.64].map((lx, li) => (
          <React.Fragment key={li}>
            <mesh position={[lx, 0.58, 2.11]}>
              <boxGeometry args={[0.28, 0.14, 0.04]} />
              <meshStandardMaterial
                ref={li === 0 ? guestCarHeadlightsRef : undefined}
                color="#fef9c3"
                emissive="#fef08a"
                emissiveIntensity={0}
              />
            </mesh>
            <mesh position={[lx * 1.24, 0.58, 2.11]}>
              <boxGeometry args={[0.12, 0.12, 0.04]} />
              <meshStandardMaterial
                ref={li === 0 ? guestHazardMatRef : undefined}
                color="#f59e0b"
                emissive="#f59e0b"
                emissiveIntensity={0.1}
              />
            </mesh>
            <mesh position={[lx, 0.58, -2.11]}>
              <boxGeometry args={[0.3, 0.14, 0.04]} />
              <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={1.5} />
            </mesh>
          </React.Fragment>
        ))}
      </group>

      {/* Detailed Low-Poly Yellow 3D School Bus */}
      <group ref={schoolBusRef} visible={false}>
        {/* Main lower & upper yellow chassis */}
        <mesh position={[0, 1.24, -0.15]} castShadow receiveShadow>
          <boxGeometry args={[2.35, 1.78, 6.2]} />
          <meshStandardMaterial color="#facc15" roughness={0.42} metalness={0.15} />
        </mesh>
        {/* Rounded roof cap */}
        <mesh position={[0, 2.18, -0.15]} castShadow>
          <boxGeometry args={[2.16, 0.14, 5.95]} />
          <meshStandardMaterial color="#fef08a" roughness={0.45} />
        </mesh>
        {/* Black horizontal side rub-rails */}
        {[-1.185, 1.185].map((sx, idx) => (
          <mesh key={`rail-${idx}`} position={[sx, 0.88, -0.15]}>
            <boxGeometry args={[0.03, 0.1, 6.0]} />
            <meshStandardMaterial color="#1e293b" roughness={0.6} />
          </mesh>
        ))}

        {/* Sloped front engine hood & radiator grille */}
        <mesh position={[0, 0.92, 3.42]} rotation={[0.1, 0, 0]} castShadow>
          <boxGeometry args={[2.06, 0.88, 1.05]} />
          <meshStandardMaterial color="#eab308" roughness={0.42} />
        </mesh>
        {/* Front radiator grille with horizontal chrome slats */}
        <mesh position={[0, 0.88, 3.96]}>
          <boxGeometry args={[1.3, 0.56, 0.04]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.5} />
        </mesh>
        {[0.74, 0.88, 1.02].map((gy, gi) => (
          <mesh key={`grille-${gi}`} position={[0, gy, 3.99]}>
            <boxGeometry args={[1.18, 0.035, 0.02]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
          </mesh>
        ))}

        {/* Front & Rear matte-black bumpers */}
        <mesh position={[0, 0.44, 3.98]} castShadow>
          <boxGeometry args={[2.28, 0.22, 0.18]} />
          <meshStandardMaterial color="#0f172a" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.44, -3.28]} castShadow>
          <boxGeometry args={[2.32, 0.22, 0.16]} />
          <meshStandardMaterial color="#0f172a" roughness={0.65} />
        </mesh>

        {/* Front headlights & amber turn signals */}
        {[-0.84, 0.84].map((lx, li) => (
          <React.Fragment key={`hl-${li}`}>
            <mesh position={[lx, 0.78, 3.96]}>
              <boxGeometry args={[0.24, 0.16, 0.04]} />
              <meshStandardMaterial
                color="#fef9c3"
                emissive="#fef08a"
                emissiveIntensity={2.2}
              />
            </mesh>
            <mesh position={[lx * 1.15, 0.78, 3.96]}>
              <boxGeometry args={[0.1, 0.16, 0.04]} />
              <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.4} />
            </mesh>
            {/* Rear taillights */}
            <mesh position={[lx, 0.78, -3.26]}>
              <boxGeometry args={[0.26, 0.16, 0.04]} />
              <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={1.6} />
            </mesh>
          </React.Fragment>
        ))}

        {/* Wide reflective front windshield + center pillar + wipers */}
        <mesh position={[0, 1.66, 2.96]} rotation={[-0.12, 0, 0]}>
          <boxGeometry args={[2.08, 0.68, 0.05]} />
          <meshStandardMaterial color="#0f172a" roughness={0.12} metalness={0.85} />
        </mesh>
        <mesh position={[0, 1.66, 2.99]} rotation={[-0.12, 0, 0]}>
          <boxGeometry args={[0.06, 0.68, 0.03]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} />
        </mesh>

        {/* Segmented side passenger windows (5 windows per side) */}
        {[-2.2, -1.1, 0.0, 1.1, 2.2].map((wz, wi) => (
          <React.Fragment key={`win-${wi}`}>
            <mesh position={[-1.185, 1.62, wz]}>
              <boxGeometry args={[0.03, 0.62, 0.86]} />
              <meshStandardMaterial color="#0f172a" roughness={0.15} metalness={0.75} />
            </mesh>
            <mesh position={[1.185, 1.62, wz]}>
              <boxGeometry args={[0.03, 0.62, 0.86]} />
              <meshStandardMaterial color="#0f172a" roughness={0.15} metalness={0.75} />
            </mesh>
          </React.Fragment>
        ))}

        {/* Side wing mirrors */}
        {[-1.28, 1.28].map((mx, mi) => (
          <group key={`mirror-${mi}`} position={[mx, 1.5, 2.85]}>
            <mesh position={[mx > 0 ? -0.06 : 0.06, 0, 0]}>
              <boxGeometry args={[0.14, 0.03, 0.03]} />
              <meshStandardMaterial color="#1e293b" metalness={0.6} />
            </mesh>
            <mesh>
              <boxGeometry args={[0.05, 0.24, 0.12]} />
              <meshStandardMaterial color="#0f172a" roughness={0.4} />
            </mesh>
          </group>
        ))}

        {/* Rooftop illuminated OKUL light box */}
        <group position={[0, 2.34, 2.55]}>
          <mesh>
            <boxGeometry args={[1.18, 0.22, 0.24]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.125]}>
            <boxGeometry args={[1.04, 0.14, 0.02]} />
            <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={1.6} />
          </mesh>
        </group>

        {/* Flashing amber hazard lights */}
        {[-0.86, 0.86].map((hx, idx) => (
          <mesh key={idx} position={[hx, 2.08, 2.97]}>
            <sphereGeometry args={[0.095, 8, 8]} />
            <meshStandardMaterial
              ref={idx === 0 ? hazardMatRef : undefined}
              color="#f97316"
              emissive="#f97316"
              emissiveIntensity={0.1}
            />
          </mesh>
        ))}

        {/* 4 Wheels with metallic silver rims */}
        {[
          [-1.12, 2.15],
          [1.12, 2.15],
          [-1.12, -1.95],
          [1.12, -1.95],
        ].map(([wx, wz], wi) => (
          <group key={wi} position={[wx, 0.42, wz]} rotation={[0, 0, Math.PI / 2]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.42, 0.42, 0.28, 14]} />
              <meshStandardMaterial color="#0f172a" roughness={0.85} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.23, 0.23, 0.3, 12]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};
