import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getTextures } from './textures';
import { STREET_COORDS } from '../config/villaConfig';
import { useVillaStore } from '../store/useVillaStore';
import {
  BASE_TIME_SPEED,
  computeDadCarFrame,
  computeGuestCarFrame,
  computeSchoolBusFrame,
} from '../config/routineSchedule';

interface NeighborHouseDef {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  wallColor: string;
  roofColor: string;
}

const NEIGHBOR_HOUSES: NeighborHouseDef[] = [
  { x: -32, z: -2, w: 10, h: 5.8, d: 9, wallColor: '#94a3b8', roofColor: '#334155' },
  { x: 32, z: -3, w: 11, h: 6.2, d: 9.5, wallColor: '#cbd5e1', roofColor: '#1e293b' },
  { x: -30, z: 36, w: 10.5, h: 5.5, d: 8.5, wallColor: '#cbd5e1', roofColor: '#3f3f46' },
  { x: -4, z: 36, w: 11.5, h: 6.0, d: 9.0, wallColor: '#94a3b8', roofColor: '#1e293b' },
  { x: 24, z: 36, w: 10, h: 5.8, d: 8.8, wallColor: '#d6d3d1', roofColor: '#334155' },
  { x: -56, z: 36, w: 11, h: 6.0, d: 9, wallColor: '#94a3b8', roofColor: '#1e293b' },
  { x: 54, z: 36, w: 11, h: 5.6, d: 9, wallColor: '#cbd5e1', roofColor: '#334155' },
  { x: -34, z: -34, w: 12, h: 6.2, d: 9.5, wallColor: '#94a3b8', roofColor: '#334155' },
  { x: 2, z: -35, w: 11, h: 5.8, d: 9, wallColor: '#cbd5e1', roofColor: '#1e293b' },
  { x: 34, z: -34, w: 10.5, h: 6.0, d: 9, wallColor: '#d6d3d1', roofColor: '#334155' },
];

const TRAFFIC_CARS = [
  { baseOffset: -55, laneZ: STREET_COORDS.nearLaneZ, dir: 1, speed: 6.2, color: '#64748b' },
  { baseOffset: 30, laneZ: STREET_COORDS.farLaneZ, dir: -1, speed: 5.4, color: '#dc2626' },
  { baseOffset: -15, laneZ: STREET_COORDS.farLaneZ, dir: -1, speed: 7.0, color: '#0284c7' },
];

export const NeighborhoodAndTraffic: React.FC = () => {
  const tex = useMemo(() => getTextures(), []);
  const carRefs = useRef<Array<THREE.Group | null>>([]);
  const carPositions = useRef<number[]>(TRAFFIC_CARS.map((c) => c.baseOffset));

  const isNight = useVillaStore((s) => s.villaState.time.hour < 6.5 || s.villaState.time.hour >= 18.5);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const { isPlaying, timeSpeed, villaState } = useVillaStore.getState();
    const { hour: curHour, dayOfWeek } = villaState.time;
    const speedMult = isPlaying ? Math.min(10, Math.max(0.25, timeSpeed / BASE_TIME_SPEED)) : 0;
    const dadCar = computeDadCarFrame(curHour, dayOfWeek);
    const guestCar = computeGuestCarFrame(curHour, dayOfWeek);
    const bus = computeSchoolBusFrame(curHour, dayOfWeek);

    TRAFFIC_CARS.forEach((car, idx) => {
      const grp = carRefs.current[idx];
      if (!grp) return;

      let x = carPositions.current[idx];

      // Simple lane safety: yield if school bus, guest car, or dad's car is near in the near lane
      let blocked = !isPlaying;
      if (!blocked && car.dir === 1 && car.laneZ === STREET_COORDS.nearLaneZ) {
        if (bus.visible && x < bus.pos[0] && bus.pos[0] - x < 12) blocked = true;
        if (guestCar.visible && x < guestCar.pos[0] && guestCar.pos[0] - x < 12) blocked = true;
        if (
          dadCar.visible &&
          Math.abs(dadCar.pos[2] - STREET_COORDS.nearLaneZ) < 3.0 &&
          x < dadCar.pos[0] &&
          dadCar.pos[0] - x < 11
        ) {
          blocked = true;
        }
      }

      if (!blocked) {
        const step = Math.min(2.5, car.speed * dt * speedMult);
        x += car.dir * step;
        if (car.dir === 1 && x > 82) x = -82;
        if (car.dir === -1 && x < -82) x = 82;
        carPositions.current[idx] = x;
      }

      grp.position.set(x, 0, car.laneZ);
    });
  });

  return (
    <group>
      {/* Distant Neighborhood Ground Planes surrounding the plot (never crossing under pool!) */}
      {[
        { pos: [0, -0.05, -63] as [number, number, number], args: [220, 94] as [number, number] },
        { pos: [0, -0.05, 62] as [number, number, number], args: [220, 96] as [number, number] },
        { pos: [-64, -0.05, -1] as [number, number, number], args: [92, 30] as [number, number] },
        { pos: [64, -0.05, -1] as [number, number, number], args: [92, 30] as [number, number] },
      ].map((patch, idx) => (
        <mesh key={`bg-grass-${idx}`} position={patch.pos} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={patch.args} />
          <meshStandardMaterial map={tex.grass} color="#344e2b" roughness={0.96} />
        </mesh>
      ))}

      {/* Sidewalks (Front of plot & across street) */}
      <mesh position={[0, 0.01, 15.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[180, 2.2]} />
        <meshStandardMaterial map={tex.paverStone} color="#94a3b8" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.01, 24.9]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[180, 2.2]} />
        <meshStandardMaterial map={tex.paverStone} color="#94a3b8" roughness={0.85} />
      </mesh>

      {/* Two-Lane Asphalt Neighborhood Street */}
      <mesh position={[0, 0.005, 20.0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[180, 7.6]} />
        <meshStandardMaterial map={tex.asphalt} roughness={0.9} />
      </mesh>

      {/* Dashed Road Center Line */}
      {Array.from({ length: 24 }).map((_, i) => (
        <mesh key={i} position={[-76 + i * 6.6, 0.012, 20.0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.2, 0.16]} />
          <meshBasicMaterial color="#e2e8f0" />
        </mesh>
      ))}

      {/* Street Lamps along Sidewalk (Emissive only, NO shadow casting) */}
      {[-44, -22, 0, 22, 44].map((lx, idx) => (
        <group key={`sl-${idx}`} position={[lx, 0, 24.4]}>
          <mesh position={[0, 2.7, 0]}>
            <cylinderGeometry args={[0.07, 0.1, 5.4, 7]} />
            <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.7} />
          </mesh>
          <mesh position={[0, 5.4, -0.5]}>
            <boxGeometry args={[0.25, 0.12, 1.1]} />
            <meshStandardMaterial color="#1e293b" roughness={0.4} />
          </mesh>
          <mesh position={[0, 5.33, -0.85]}>
            <boxGeometry args={[0.22, 0.04, 0.36]} />
            <meshStandardMaterial
              color={isNight ? '#fef08a' : '#475569'}
              emissive={isNight ? '#fbbf24' : '#000000'}
              emissiveIntensity={isNight ? 2.6 : 0}
            />
          </mesh>
        </group>
      ))}

      {/* Low-Poly Hollow Shadowless Neighbor Houses */}
      {NEIGHBOR_HOUSES.map((nh, idx) => (
        <group key={`nh-${idx}`} position={[nh.x, 0, nh.z]}>
          {/* Body */}
          <mesh position={[0, nh.h / 2, 0]}>
            <boxGeometry args={[nh.w, nh.h, nh.d]} />
            <meshStandardMaterial color={nh.wallColor} roughness={0.9} />
          </mesh>
          {/* Pitched / Flat Roof Cap */}
          <mesh position={[0, nh.h + 0.35, 0]}>
            <boxGeometry args={[nh.w + 0.6, 0.7, nh.d + 0.6]} />
            <meshStandardMaterial color={nh.roofColor} roughness={0.85} />
          </mesh>
          {/* Warm Emissive Night Windows on Front & Back */}
          {[-nh.w * 0.25, nh.w * 0.25].map((wx, wi) => (
            <React.Fragment key={wi}>
              <mesh position={[wx, nh.h * 0.35, nh.d / 2 + 0.03]}>
                <planeGeometry args={[1.5, 1.2]} />
                <meshStandardMaterial
                  color={isNight ? '#fde68a' : '#334155'}
                  emissive={isNight ? '#f59e0b' : '#000000'}
                  emissiveIntensity={isNight ? 1.8 : 0}
                />
              </mesh>
              <mesh position={[wx, nh.h * 0.72, nh.d / 2 + 0.03]}>
                <planeGeometry args={[1.5, 1.2]} />
                <meshStandardMaterial
                  color={isNight ? '#fde68a' : '#334155'}
                  emissive={isNight ? '#f59e0b' : '#000000'}
                  emissiveIntensity={isNight ? 1.5 : 0}
                />
              </mesh>
              <mesh position={[wx, nh.h * 0.55, -nh.d / 2 - 0.03]} rotation={[0, Math.PI, 0]}>
                <planeGeometry args={[1.5, 1.2]} />
                <meshStandardMaterial
                  color={isNight ? '#fde68a' : '#334155'}
                  emissive={isNight ? '#f59e0b' : '#000000'}
                  emissiveIntensity={isNight ? 1.5 : 0}
                />
              </mesh>
            </React.Fragment>
          ))}
        </group>
      ))}

      {/* Low-Poly Shadowless Neighborhood Traffic Cars */}
      {TRAFFIC_CARS.map((car, idx) => (
        <group
          key={`tc-${idx}`}
          ref={(el) => {
            carRefs.current[idx] = el;
          }}
          position={[car.baseOffset, 0, car.laneZ]}
          rotation={[0, car.dir === 1 ? Math.PI / 2 : -Math.PI / 2, 0]}
        >
          {/* Lower body */}
          <mesh position={[0, 0.52, 0]}>
            <boxGeometry args={[1.7, 0.58, 3.8]} />
            <meshStandardMaterial color={car.color} roughness={0.45} metalness={0.35} />
          </mesh>
          {/* Cabin */}
          <mesh position={[0, 1.0, -0.15]}>
            <boxGeometry args={[1.45, 0.48, 2.0]} />
            <meshStandardMaterial color="#1e293b" roughness={0.25} />
          </mesh>
          {/* Wheels */}
          {[
            [-0.82, 1.15],
            [0.82, 1.15],
            [-0.82, -1.15],
            [0.82, -1.15],
          ].map(([wx, wz], wi) => (
            <mesh key={wi} position={[wx, 0.3, wz]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.3, 0.3, 0.2, 10]} />
              <meshStandardMaterial color="#0f172a" roughness={0.8} />
            </mesh>
          ))}
          {/* Headlights & Taillights */}
          {[-0.58, 0.58].map((lx, li) => (
            <React.Fragment key={li}>
              <mesh position={[lx, 0.54, 1.92]}>
                <boxGeometry args={[0.26, 0.14, 0.04]} />
                <meshStandardMaterial
                  color="#fef9c3"
                  emissive="#fef08a"
                  emissiveIntensity={isNight ? 2.5 : 0.7}
                />
              </mesh>
              <mesh position={[lx, 0.54, -1.92]}>
                <boxGeometry args={[0.26, 0.14, 0.04]} />
                <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={1.6} />
              </mesh>
            </React.Fragment>
          ))}
        </group>
      ))}
    </group>
  );
};
