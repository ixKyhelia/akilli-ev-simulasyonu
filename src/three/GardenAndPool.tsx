import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getTextures } from './textures';
import {
  GATE_COORDS,
  PLOT_BOUNDS,
  POOL_BOUNDS,
  SECURITY_CAMERAS,
} from '../config/villaConfig';
import { BASE_TIME_SPEED } from '../config/routineSchedule';
import { useVillaStore } from '../store/useVillaStore';

const InstancedPerimeterTrees: React.FC = () => {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const foliageRef = useRef<THREE.InstancedMesh>(null);

  const treeTransforms = useMemo(() => {
    const items: Array<{ x: number; z: number; scale: number; rot: number }> = [];
    // Rear fence inside edge (Z = -15.0)
    for (let x = -16.8; x <= 16.8; x += 2.2) {
      items.push({ x, z: -15.0, scale: 0.9 + ((Math.abs(x * 7) % 5) * 0.08), rot: x * 0.4 });
    }
    // Left fence inside edge (X = -17.0)
    for (let z = -12.8; z <= 12.2; z += 2.3) {
      items.push({ x: -17.0, z, scale: 0.92 + ((Math.abs(z * 5) % 4) * 0.07), rot: z * 0.3 });
    }
    // Right fence inside edge (X = +17.0)
    for (let z = -12.8; z <= 12.2; z += 2.3) {
      items.push({ x: 17.0, z, scale: 0.92 + ((Math.abs(z * 3) % 4) * 0.07), rot: z * 0.5 });
    }
    // Front fence inside edge (Z = +13.0), skipping driveway [-12.8..-7.2] & walkway [-1.6..+1.2]
    for (let x = -16.5; x <= 16.5; x += 2.1) {
      if ((x >= -13.2 && x <= -6.8) || (x >= -1.9 && x <= 1.5)) continue;
      items.push({ x, z: 13.0, scale: 0.85 + ((Math.abs(x * 9) % 4) * 0.06), rot: x * 0.6 });
    }
    return items;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    treeTransforms.forEach((t, i) => {
      if (trunkRef.current) {
        dummy.position.set(t.x, 0.55 * t.scale, t.z);
        dummy.rotation.set(0, t.rot, 0);
        dummy.scale.set(t.scale, t.scale, t.scale);
        dummy.updateMatrix();
        trunkRef.current.setMatrixAt(i, dummy.matrix);
      }
      if (foliageRef.current) {
        dummy.position.set(t.x, 2.35 * t.scale, t.z);
        dummy.rotation.set(0, t.rot, 0);
        dummy.scale.set(t.scale, t.scale, t.scale);
        dummy.updateMatrix();
        foliageRef.current.setMatrixAt(i, dummy.matrix);
      }
    });
    if (trunkRef.current) trunkRef.current.instanceMatrix.needsUpdate = true;
    if (foliageRef.current) foliageRef.current.instanceMatrix.needsUpdate = true;
  }, [treeTransforms]);

  return (
    <group>
      {/* Single draw call for all tree trunks */}
      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, treeTransforms.length]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[0.14, 0.2, 1.1, 7]} />
        <meshStandardMaterial color="#4e3524" roughness={0.9} />
      </instancedMesh>
      {/* Single draw call for all cypress/thuja crowns */}
      <instancedMesh
        ref={foliageRef}
        args={[undefined, undefined, treeTransforms.length]}
        castShadow
        receiveShadow
      >
        <coneGeometry args={[0.72, 3.2, 8]} />
        <meshStandardMaterial color="#1f4d2b" roughness={0.85} />
      </instancedMesh>
    </group>
  );
};

const BollardLight: React.FC<{
  pos: [number, number, number];
  on: boolean;
  glowTex: THREE.CanvasTexture;
}> = ({ pos, on, glowTex }) => (
  <group position={pos}>
    <mesh position={[0, 0.26, 0]} castShadow>
      <cylinderGeometry args={[0.06, 0.07, 0.52, 8]} />
      <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.7} />
    </mesh>
    <mesh position={[0, 0.46, 0]}>
      <cylinderGeometry args={[0.065, 0.065, 0.1, 8]} />
      <meshStandardMaterial
        color={on ? '#fff6dc' : '#334155'}
        emissive={on ? '#ffd27d' : '#000000'}
        emissiveIntensity={on ? 2.4 : 0}
      />
    </mesh>
    {on && (
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.9, 1.9]} />
        <meshBasicMaterial
          map={glowTex}
          color="#ffd27d"
          transparent
          opacity={0.32}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    )}
  </group>
);

const PerimeterWallLight: React.FC<{
  pos: [number, number, number];
  rotY: number;
  on: boolean;
  glowTex: THREE.CanvasTexture;
}> = ({ pos, rotY, on, glowTex }) => (
  <group position={pos} rotation={[0, rotY, 0]}>
    <mesh>
      <boxGeometry args={[0.24, 0.16, 0.08]} />
      <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.7} />
    </mesh>
    <mesh position={[0, -0.05, 0.02]}>
      <boxGeometry args={[0.2, 0.04, 0.06]} />
      <meshStandardMaterial
        color={on ? '#fff6dc' : '#334155'}
        emissive={on ? '#ffd27d' : '#000000'}
        emissiveIntensity={on ? 2.4 : 0}
      />
    </mesh>
    {on && (
      <>
        <mesh position={[0, 0.34, 0.01]}>
          <planeGeometry args={[0.9, 0.9]} />
          <meshBasicMaterial
            map={glowTex}
            color="#ffd27d"
            transparent
            opacity={0.22}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, -0.52, 0.01]}>
          <planeGeometry args={[1.2, 1.3]} />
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

const AnimatedPool: React.FC = () => {
  const tex = useMemo(() => getTextures(), []);
  const poolLight = useVillaStore((s) => s.villaState.pool.light);
  const hasWater = useVillaStore((s) => s.villaState.pool.waterLevel > 5);
  const waterMeshRef = useRef<THREE.Mesh>(null);
  const jet1Ref = useRef<THREE.Mesh>(null);
  const jet2Ref = useRef<THREE.Mesh>(null);
  const currentWaterYRef = useRef(-0.2);

  const waterGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(POOL_BOUNDS.width - 0.25, POOL_BOUNDS.depth - 0.25, 28, 20);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  const basePositions = useMemo(() => {
    return Float32Array.from(waterGeo.attributes.position.array as Float32Array);
  }, [waterGeo]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const livePool = useVillaStore.getState().villaState.pool;
    const targetY =
      -POOL_BOUNDS.basinDepth + 0.12 + (livePool.waterLevel / 100) * (POOL_BOUNDS.basinDepth - 0.22);
    currentWaterYRef.current = THREE.MathUtils.lerp(
      currentWaterYRef.current,
      targetY,
      Math.min(1, delta * 3.5)
    );

    if (waterMeshRef.current) {
      waterMeshRef.current.position.y = currentWaterYRef.current;
      waterMeshRef.current.visible = livePool.waterLevel > 1;

      const posAttr = waterGeo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const amp = livePool.circulation ? 0.055 : 0.018;
      const speed = livePool.circulation ? 4.2 : 1.7;

      for (let i = 0; i < posAttr.count; i++) {
        const bx = basePositions[i * 3];
        const bz = basePositions[i * 3 + 2];
        const wave =
          Math.sin(bx * 1.45 + t * speed) * amp +
          Math.cos(bz * 1.85 - t * speed * 0.85) * amp * 0.8 +
          (livePool.circulation
            ? Math.sin((bx + bz) * 2.8 - t * 6.5) * 0.022
            : 0);
        arr[i * 3 + 1] = wave;
      }
      posAttr.needsUpdate = true;
      waterGeo.computeVertexNormals();
    }

    // Circulation return jet animation
    const showJets = livePool.circulation && livePool.waterLevel > 25;
    if (jet1Ref.current && jet2Ref.current) {
      jet1Ref.current.visible = showJets;
      jet2Ref.current.visible = showJets;
      if (showJets) {
        const pulse = 0.85 + Math.sin(t * 10) * 0.2;
        jet1Ref.current.scale.set(pulse, 1, pulse);
        jet2Ref.current.scale.set(pulse, 1, pulse);
        jet1Ref.current.position.y = currentWaterYRef.current + 0.04;
        jet2Ref.current.position.y = currentWaterYRef.current + 0.04;
      }
    }
  });

  const { centerX, centerZ, width, depth, basinDepth } = POOL_BOUNDS;

  return (
    <group>
      {/* Pool Coping Deck Border */}
      <mesh position={[centerX, 0.03, centerZ - depth / 2 - 0.35]} receiveShadow>
        <boxGeometry args={[width + 1.4, 0.06, 0.7]} />
        <meshStandardMaterial map={tex.paverStone} roughness={0.65} />
      </mesh>
      <mesh position={[centerX, 0.03, centerZ + depth / 2 + 0.35]} receiveShadow>
        <boxGeometry args={[width + 1.4, 0.06, 0.7]} />
        <meshStandardMaterial map={tex.paverStone} roughness={0.65} />
      </mesh>
      <mesh position={[centerX - width / 2 - 0.35, 0.03, centerZ]} receiveShadow>
        <boxGeometry args={[0.7, 0.06, depth]} />
        <meshStandardMaterial map={tex.paverStone} roughness={0.65} />
      </mesh>
      <mesh position={[centerX + width / 2 + 0.35, 0.03, centerZ]} receiveShadow>
        <boxGeometry args={[0.7, 0.06, depth]} />
        <meshStandardMaterial map={tex.paverStone} roughness={0.65} />
      </mesh>

      {/* Mosaic Pool Basin Floor & 4 Walls */}
      <mesh position={[centerX, -basinDepth, centerZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial
          map={tex.poolMosaic}
          roughness={0.28}
          emissive={poolLight ? '#00b4d8' : '#000000'}
          emissiveIntensity={poolLight ? 0.45 : 0}
        />
      </mesh>
      <mesh position={[centerX, -basinDepth / 2, centerZ - depth / 2]} receiveShadow>
        <boxGeometry args={[width, basinDepth, 0.14]} />
        <meshStandardMaterial
          map={tex.poolMosaic}
          roughness={0.28}
          emissive={poolLight ? '#00b4d8' : '#000000'}
          emissiveIntensity={poolLight ? 0.35 : 0}
        />
      </mesh>
      <mesh position={[centerX, -basinDepth / 2, centerZ + depth / 2]} receiveShadow>
        <boxGeometry args={[width, basinDepth, 0.14]} />
        <meshStandardMaterial
          map={tex.poolMosaic}
          roughness={0.28}
          emissive={poolLight ? '#00b4d8' : '#000000'}
          emissiveIntensity={poolLight ? 0.35 : 0}
        />
      </mesh>
      <mesh position={[centerX - width / 2, -basinDepth / 2, centerZ]} receiveShadow>
        <boxGeometry args={[0.14, basinDepth, depth]} />
        <meshStandardMaterial
          map={tex.poolMosaic}
          roughness={0.28}
          emissive={poolLight ? '#00b4d8' : '#000000'}
          emissiveIntensity={poolLight ? 0.35 : 0}
        />
      </mesh>
      <mesh position={[centerX + width / 2, -basinDepth / 2, centerZ]} receiveShadow>
        <boxGeometry args={[0.14, basinDepth, depth]} />
        <meshStandardMaterial
          map={tex.poolMosaic}
          roughness={0.28}
          emissive={poolLight ? '#00b4d8' : '#000000'}
          emissiveIntensity={poolLight ? 0.35 : 0}
        />
      </mesh>

      {/* Stainless Steel Pool Ladder */}
      <group position={[centerX - width / 2 + 0.25, -0.35, centerZ - 1.5]}>
        <mesh position={[0, 0.45, -0.22]}>
          <cylinderGeometry args={[0.025, 0.025, 1.3, 8]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.45, 0.22]}>
          <cylinderGeometry args={[0.025, 0.025, 1.3, 8]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
        </mesh>
      </group>

      {/* Underwater LED Strip Bars (Emissive, NO shadow casting) */}
      <mesh position={[centerX, -0.65, centerZ - depth / 2 + 0.1]}>
        <boxGeometry args={[width - 1.4, 0.08, 0.05]} />
        <meshStandardMaterial
          color={poolLight ? '#90e0ef' : '#334155'}
          emissive={poolLight ? '#00e5ff' : '#000000'}
          emissiveIntensity={poolLight ? 3.5 : 0}
        />
      </mesh>
      <mesh position={[centerX, -0.65, centerZ + depth / 2 - 0.1]}>
        <boxGeometry args={[width - 1.4, 0.08, 0.05]} />
        <meshStandardMaterial
          color={poolLight ? '#90e0ef' : '#334155'}
          emissive={poolLight ? '#00e5ff' : '#000000'}
          emissiveIntensity={poolLight ? 3.5 : 0}
        />
      </mesh>

      {/* Strong shadowless underwater turquoise LED PointLights */}
      {poolLight && hasWater && (
        <>
          <pointLight
            position={[centerX - 2.3, -0.35, centerZ]}
            color="#00e5ff"
            intensity={22}
            distance={13}
            decay={2}
            castShadow={false}
          />
          <pointLight
            position={[centerX + 2.3, -0.35, centerZ]}
            color="#00e5ff"
            intensity={22}
            distance={13}
            decay={2}
            castShadow={false}
          />
        </>
      )}

      {/* Circulation Return Stream Visuals */}
      <mesh ref={jet1Ref} position={[centerX - width / 2 + 0.55, -0.1, centerZ - 1.2]} rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.25, 1.0, 10, 1, true]} />
        <meshBasicMaterial color="#e0f2fe" transparent opacity={0.35} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={jet2Ref} position={[centerX - width / 2 + 0.55, -0.1, centerZ + 1.2]} rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.25, 1.0, 10, 1, true]} />
        <meshBasicMaterial color="#e0f2fe" transparent opacity={0.35} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>

      {/* Dynamic Animated Crystal Turquoise Water Surface */}
      <mesh ref={waterMeshRef} position={[centerX, -0.2, centerZ]} geometry={waterGeo}>
        <meshPhysicalMaterial
          color={poolLight ? '#48cae4' : '#00b4d8'}
          emissive={poolLight ? '#00b4d8' : '#000000'}
          emissiveIntensity={poolLight ? 0.55 : 0}
          transparent
          opacity={0.58}
          roughness={0.05}
          metalness={0.08}
          ior={1.33}
          reflectivity={0.9}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};

const DROPLETS_PER_HEAD = 60;

const LawnSprinklers: React.FC<{ active: boolean }> = ({ active }) => {
  const pointsRef = useRef<THREE.Points>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const positions: Array<[number, number]> = useMemo(
    () => [
      [-14.5, -11.0],
      [0.0, -11.5],
      [12.5, -10.5],
      [12.5, -2.5],
      [3.0, 11.5],
      [-4.8, 10.5],
    ],
    []
  );

  const totalDrops = positions.length * DROPLETS_PER_HEAD;

  const { dropletGeo, seeds } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const posArr = new Float32Array(totalDrops * 3);
    const seedArr = new Float32Array(totalDrops * 3); // [phaseOffset, radiusScale, streamSide]
    for (let i = 0; i < totalDrops; i++) {
      seedArr[i * 3] = ((i * 0.6180339) % 1);
      seedArr[i * 3 + 1] = 0.72 + ((i * 17) % 10) * 0.045;
      seedArr[i * 3 + 2] = i % 2 === 0 ? 0 : Math.PI;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    return { dropletGeo: geo, seeds: seedArr };
  }, [totalDrops]);

  useEffect(() => {
    return () => {
      dropletGeo.dispose();
    };
  }, [dropletGeo]);

  useFrame(({ clock }) => {
    if (!activeRef.current || !pointsRef.current) return;
    const t = clock.getElapsedTime();
    const posAttr = dropletGeo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;

    for (let sIdx = 0; sIdx < positions.length; sIdx++) {
      const [hx, hz] = positions[sIdx];
      const baseAngle = t * 1.5 + sIdx * 1.05;

      for (let d = 0; d < DROPLETS_PER_HEAD; d++) {
        const idx = sIdx * DROPLETS_PER_HEAD + d;
        const phase = seeds[idx * 3];
        const rScale = seeds[idx * 3 + 1];
        const streamSide = seeds[idx * 3 + 2];

        const u = (t * 0.95 + phase) % 1;
        const angle = baseAngle + streamSide + Math.sin(d * 1.7) * 0.14;
        const r = 1.95 * rScale * u;
        const y = 0.05 + 3.4 * u * (1 - u);

        arr[idx * 3] = hx + Math.cos(angle) * r;
        arr[idx * 3 + 1] = Math.max(0.02, y);
        arr[idx * 3 + 2] = hz + Math.sin(angle) * r;
      }
    }
    posAttr.needsUpdate = true;
  });

  return (
    <group>
      {/* Low-profile flush black sprinkler heads embedded in lawn */}
      {positions.map(([sx, sz], idx) => (
        <group key={idx} position={[sx, 0.015, sz]}>
          <mesh>
            <cylinderGeometry args={[0.07, 0.09, 0.045, 10]} />
            <meshStandardMaterial color="#0f172a" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.025, 0]}>
            <cylinderGeometry args={[0.028, 0.028, 0.015, 8]} />
            <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* Single draw-call parabolic water droplet particle system */}
      {active && (
        <points ref={pointsRef} geometry={dropletGeo} frustumCulled={false}>
          <pointsMaterial
            color="#e0f2fe"
            size={0.11}
            sizeAttenuation
            transparent
            opacity={0.78}
            depthWrite={false}
          />
        </points>
      )}
    </group>
  );
};

const MountedSecurityCameras: React.FC = () => {
  const activeCctv = useVillaStore((s) => s.activeCctv);
  const cctvPan = useVillaStore((s) => s.cctvPan);
  const cctvTilt = useVillaStore((s) => s.cctvTilt);
  const setActiveCctv = useVillaStore((s) => s.setActiveCctv);
  const ledRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);

  useFrame(({ clock }) => {
    const blink = Math.sin(clock.getElapsedTime() * 5) > 0;
    ledRefs.current.forEach((mat) => {
      if (mat) {
        mat.emissiveIntensity = blink ? 3.2 : 0.4;
      }
    });
  });

  return (
    <group>
      {Object.values(SECURITY_CAMERAS).map((cam, idx) => {
        const dir = new THREE.Vector3(
          cam.lookAt[0] - cam.camPos[0],
          cam.lookAt[1] - cam.camPos[1],
          cam.lookAt[2] - cam.camPos[2]
        ).normalize();
        const yaw = Math.atan2(dir.x, dir.z);
        const pitch = -Math.asin(dir.y);
        const isSelected = activeCctv === cam.id;

        return (
          <group key={cam.id}>
            {/* Physical mount: Grounded pole OR wall bracket */}
            {cam.mountType === 'pole' ? (
              <group position={[cam.mountPos[0], 0, cam.mountPos[2]]}>
                {/* Concrete footing */}
                <mesh position={[0, 0.08, 0]} castShadow>
                  <cylinderGeometry args={[0.2, 0.24, 0.16, 10]} />
                  <meshStandardMaterial color="#475569" roughness={0.85} />
                </mesh>
                {/* Metal pole */}
                <mesh position={[0, 2.225, 0]} castShadow>
                  <cylinderGeometry args={[0.06, 0.08, 4.45, 10]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.35} />
                </mesh>
                {/* Horizontal arm aligned along vector from pole top to camera body */}
                <mesh
                  position={[
                    (cam.camPos[0] - cam.mountPos[0]) * 0.5,
                    cam.camPos[1],
                    (cam.camPos[2] - cam.mountPos[2]) * 0.5,
                  ]}
                  rotation={[
                    0,
                    Math.atan2(
                      cam.camPos[0] - cam.mountPos[0],
                      cam.camPos[2] - cam.mountPos[2]
                    ),
                    0,
                  ]}
                >
                  <boxGeometry args={[0.06, 0.06, 0.38]} />
                  <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
                </mesh>
              </group>
            ) : (
              /* Wall bracket anchored directly to solid exterior corner */
              <group position={cam.mountPos}>
                <mesh>
                  <boxGeometry args={[0.16, 0.18, 0.16]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
                </mesh>
                <mesh
                  position={[
                    (cam.camPos[0] - cam.mountPos[0]) * 0.5,
                    (cam.camPos[1] - cam.mountPos[1]) * 0.5,
                    (cam.camPos[2] - cam.mountPos[2]) * 0.5,
                  ]}
                  rotation={[
                    0,
                    Math.atan2(
                      cam.camPos[0] - cam.mountPos[0],
                      cam.camPos[2] - cam.mountPos[2]
                    ),
                    0,
                  ]}
                >
                  <boxGeometry args={[0.06, 0.06, 0.3]} />
                  <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
                </mesh>
              </group>
            )}

            {/* Camera Bullet Body oriented towards lookAt (+ PTZ offset when active) */}
            <group
              position={cam.camPos}
              rotation={[
                isSelected ? pitch - cctvTilt : pitch,
                isSelected ? yaw - cctvPan : yaw,
                0,
              ]}
              onClick={(e) => {
                e.stopPropagation();
                setActiveCctv(cam.id);
              }}
            >
              <mesh castShadow>
                <boxGeometry args={[0.16, 0.14, 0.34]} />
                <meshStandardMaterial
                  color={isSelected ? '#38bdf8' : '#f1f5f9'}
                  roughness={0.35}
                  metalness={0.4}
                />
              </mesh>
              {/* Lens hood */}
              <mesh position={[0, 0, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.06, 0.06, 0.08, 12]} />
                <meshStandardMaterial color="#0f172a" roughness={0.2} metalness={0.8} />
              </mesh>
              {/* Blinking red REC LED */}
              <mesh position={[0.05, 0.05, 0.18]}>
                <sphereGeometry args={[0.022, 8, 8]} />
                <meshStandardMaterial
                  ref={(el) => {
                    ledRefs.current[idx] = el;
                  }}
                  color="#ef4444"
                  emissive="#ef4444"
                  emissiveIntensity={2.5}
                />
              </mesh>
            </group>
          </group>
        );
      })}
    </group>
  );
};

export const GardenAndPool: React.FC = () => {
  const tex = useMemo(() => getTextures(), []);
  const gardenLights = useVillaStore((s) => s.villaState.garden.lights);
  const sprinklers = useVillaStore((s) => s.villaState.garden.sprinklers);
  const isDryGrass = useVillaStore((s) => s.villaState.garden.moisture < 30);
  const toggleGate = useVillaStore((s) => s.toggleGate);

  const slidingGateRef = useRef<THREE.Group>(null);
  const pedGateRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const { isPlaying, timeSpeed, villaState } = useVillaStore.getState();
    const liveGates = villaState.gates;
    const speedMult = isPlaying ? Math.max(1, timeSpeed / BASE_TIME_SPEED) : 1;
    // Animate sliding vehicle gate along X axis synchronized with simulation speed
    if (slidingGateRef.current) {
      const targetX = liveGates.slidingGate ? -15.0 : -10.0;
      const curX = slidingGateRef.current.position.x;
      const diff = targetX - curX;
      slidingGateRef.current.position.x =
        curX + Math.sign(diff) * Math.min(Math.abs(diff), delta * 3.2 * speedMult);
    }
    // Animate hinged pedestrian gate inward synchronized with simulation speed
    if (pedGateRef.current) {
      const targetRot = liveGates.pedestrianGate ? Math.PI * 0.48 : 0;
      pedGateRef.current.rotation.y = THREE.MathUtils.lerp(
        pedGateRef.current.rotation.y,
        targetRot,
        Math.min(1, delta * 5.5 * speedMult)
      );
    }
  });

  // 4-piece lawn derived dynamically from POOL_BOUNDS so zero grass overlaps pool
  const lawnPieces: Array<{ cx: number; cz: number; w: number; d: number }> = [
    // Back lawn (minZ to POOL.minZ, full width)
    {
      cx: (PLOT_BOUNDS.minX + PLOT_BOUNDS.maxX) / 2,
      cz: (PLOT_BOUNDS.minZ + POOL_BOUNDS.minZ) / 2,
      w: PLOT_BOUNDS.maxX - PLOT_BOUNDS.minX,
      d: POOL_BOUNDS.minZ - PLOT_BOUNDS.minZ,
    },
    // Left lawn beside pool (POOL.minZ to PLOT.maxZ, PLOT.minX to POOL.minX)
    {
      cx: (PLOT_BOUNDS.minX + POOL_BOUNDS.minX) / 2,
      cz: (POOL_BOUNDS.minZ + PLOT_BOUNDS.maxZ) / 2,
      w: POOL_BOUNDS.minX - PLOT_BOUNDS.minX,
      d: PLOT_BOUNDS.maxZ - POOL_BOUNDS.minZ,
    },
    // Right strip outside pool (POOL.minZ to PLOT.maxZ, POOL.maxX to PLOT.maxX)
    {
      cx: (POOL_BOUNDS.maxX + PLOT_BOUNDS.maxX) / 2,
      cz: (POOL_BOUNDS.minZ + PLOT_BOUNDS.maxZ) / 2,
      w: PLOT_BOUNDS.maxX - POOL_BOUNDS.maxX,
      d: PLOT_BOUNDS.maxZ - POOL_BOUNDS.minZ,
    },
    // Front strip in front of pool (POOL.maxZ to PLOT.maxZ, POOL.minX to POOL.maxX)
    {
      cx: (POOL_BOUNDS.minX + POOL_BOUNDS.maxX) / 2,
      cz: (POOL_BOUNDS.maxZ + PLOT_BOUNDS.maxZ) / 2,
      w: POOL_BOUNDS.maxX - POOL_BOUNDS.minX,
      d: PLOT_BOUNDS.maxZ - POOL_BOUNDS.maxZ,
    },
  ];

  // Moisture subtly enriches grass tint
  const grassTint = isDryGrass ? '#a3b18a' : '#ffffff';

  return (
    <group>
      {/* 4-Piece Textured Grass Lawn (no z-fighting with pool!) */}
      {lawnPieces.map((p, i) => (
        <mesh
          key={i}
          position={[p.cx, 0, p.cz]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[p.w, p.d]} />
          <meshStandardMaterial map={tex.grass} color={grassTint} roughness={0.92} />
        </mesh>
      ))}

      {/* Driveway Pavers (X: -12.5..-7.5, Z: -4.5..14.0) */}
      <mesh position={[-10.0, 0.015, 4.75]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[5.0, 18.5]} />
        <meshStandardMaterial map={tex.paverStone} roughness={0.78} />
      </mesh>

      {/* Modern Carport Canopy beside villa (X: -13.0..-7.1, Z: -4.5..2.0) */}
      <group>
        <mesh position={[-10.05, 3.25, -1.25]} castShadow receiveShadow>
          <boxGeometry args={[5.9, 0.22, 6.6]} />
          <meshStandardMaterial map={tex.woodCladding} roughness={0.65} />
        </mesh>
        {[
          [-12.8, -4.3],
          [-12.8, 1.8],
        ].map(([px, pz], idx) => (
          <mesh key={idx} position={[px, 1.6, pz]} castShadow>
            <boxGeometry args={[0.18, 3.2, 0.18]} />
            <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
      </group>

      {/* Pedestrian Walkway Pavers (X: -1.3..+0.9, Z: 3.5..14.0) */}
      <mesh position={[-0.2, 0.016, 8.75]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2.2, 10.5]} />
        <meshStandardMaterial map={tex.paverStone} color="#cbd5e1" roughness={0.7} />
      </mesh>

      {/* Bollard Lights ONLY along stone edges of walkway & driveway */}
      {[5.0, 7.8, 10.6, 13.2].map((bz, idx) => (
        <React.Fragment key={`walk-b-${idx}`}>
          <BollardLight pos={[-1.4, 0, bz]} on={gardenLights} glowTex={tex.softGlow} />
          <BollardLight pos={[1.0, 0, bz]} on={gardenLights} glowTex={tex.softGlow} />
        </React.Fragment>
      ))}
      {[3.8, 7.2, 10.6, 13.4].map((bz, idx) => (
        <React.Fragment key={`drive-b-${idx}`}>
          <BollardLight pos={[-12.65, 0, bz]} on={gardenLights} glowTex={tex.softGlow} />
          <BollardLight pos={[-7.35, 0, bz]} on={gardenLights} glowTex={tex.softGlow} />
        </React.Fragment>
      ))}

      {/* Shadowless soft warm amber PointLights for walkway, driveway & perimeter walls */}
      {gardenLights && (
        <>
          <pointLight position={[-0.2, 0.85, 6.8]} color="#ffd27d" intensity={7} distance={9.5} decay={2} castShadow={false} />
          <pointLight position={[-0.2, 0.85, 11.8]} color="#ffd27d" intensity={7} distance={9.5} decay={2} castShadow={false} />
          <pointLight position={[-10.0, 0.85, 5.5]} color="#ffd27d" intensity={7.5} distance={10} decay={2} castShadow={false} />
          <pointLight position={[-10.0, 0.85, 11.8]} color="#ffd27d" intensity={7.5} distance={10} decay={2} castShadow={false} />
          <pointLight position={[0, 1.4, -14.8]} color="#ffd27d" intensity={8} distance={11.5} decay={2} castShadow={false} />
          <pointLight position={[-16.8, 1.4, -2.0]} color="#ffd27d" intensity={8} distance={11.5} decay={2} castShadow={false} />
          <pointLight position={[16.8, 1.4, -2.0]} color="#ffd27d" intensity={8} distance={11.5} decay={2} castShadow={false} />
          <pointLight position={[9.0, 1.4, 12.8]} color="#ffd27d" intensity={8} distance={11.5} decay={2} castShadow={false} />
        </>
      )}

      {/* ================= PERIMETER FENCE / WALL ================= */}
      {/* Rear Wall Z = -16 */}
      <mesh position={[0, 0.85, PLOT_BOUNDS.minZ]} castShadow receiveShadow>
        <boxGeometry args={[36.2, 1.7, 0.28]} />
        <meshStandardMaterial map={tex.stoneCladding} roughness={0.85} />
      </mesh>
      {/* Left Wall X = -18 */}
      <mesh position={[PLOT_BOUNDS.minX, 0.85, -1.0]} castShadow receiveShadow>
        <boxGeometry args={[0.28, 1.7, 30.2]} />
        <meshStandardMaterial map={tex.stoneCladding} roughness={0.85} />
      </mesh>
      {/* Right Wall X = +18 */}
      <mesh position={[PLOT_BOUNDS.maxX, 0.85, -1.0]} castShadow receiveShadow>
        <boxGeometry args={[0.28, 1.7, 30.2]} />
        <meshStandardMaterial map={tex.stoneCladding} roughness={0.85} />
      </mesh>
      {/* Front Wall Segments Z = +14 (leaving openings for Sliding Gate [-12.5..-7.5] & Ped Gate [-1.2..+0.8]) */}
      <mesh position={[-15.25, 0.85, GATE_COORDS.frontZ]} castShadow receiveShadow>
        <boxGeometry args={[5.5, 1.7, 0.28]} />
        <meshStandardMaterial map={tex.stoneCladding} roughness={0.85} />
      </mesh>
      <mesh position={[-4.35, 0.85, GATE_COORDS.frontZ]} castShadow receiveShadow>
        <boxGeometry args={[6.3, 1.7, 0.28]} />
        <meshStandardMaterial map={tex.stoneCladding} roughness={0.85} />
      </mesh>
      <mesh position={[9.4, 0.85, GATE_COORDS.frontZ]} castShadow receiveShadow>
        <boxGeometry args={[17.2, 1.7, 0.28]} />
        <meshStandardMaterial map={tex.stoneCladding} roughness={0.85} />
      </mesh>

      {/* Modern Wall Lights on INNER surface of perimeter boundary wall */}
      {[-12, -4, 4, 12].map((lx, idx) => (
        <PerimeterWallLight
          key={`rw-${idx}`}
          pos={[lx, 1.25, PLOT_BOUNDS.minZ + 0.18]}
          rotY={0}
          on={gardenLights}
          glowTex={tex.softGlow}
        />
      ))}
      {[-10, -2, 6].map((lz, idx) => (
        <React.Fragment key={`sw-${idx}`}>
          <PerimeterWallLight pos={[PLOT_BOUNDS.minX + 0.18, 1.25, lz]} rotY={Math.PI / 2} on={gardenLights} glowTex={tex.softGlow} />
          <PerimeterWallLight pos={[PLOT_BOUNDS.maxX - 0.18, 1.25, lz]} rotY={-Math.PI / 2} on={gardenLights} glowTex={tex.softGlow} />
        </React.Fragment>
      ))}
      {[3.8, 9.0, 14.2].map((lx, idx) => (
        <PerimeterWallLight
          key={`fw-${idx}`}
          pos={[lx, 1.25, GATE_COORDS.frontZ - 0.18]}
          rotY={Math.PI}
          on={gardenLights}
          glowTex={tex.softGlow}
        />
      ))}

      {/* ================= SLIDING VEHICLE GATE & RAIL ================= */}
      <mesh position={[-12.5, 0.025, GATE_COORDS.frontZ - 0.2]} receiveShadow>
        <boxGeometry args={[10.4, 0.05, 0.12]} />
        <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.3} />
      </mesh>
      <group
        ref={slidingGateRef}
        position={[-10.0, 0.85, GATE_COORDS.frontZ - 0.2]}
        onClick={(e) => {
          e.stopPropagation();
          toggleGate('slidingGate');
        }}
      >
        <mesh castShadow>
          <boxGeometry args={[4.95, 1.55, 0.1]} />
          <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.35} />
        </mesh>
        {/* Horizontal architectural accent slats */}
        {[-0.45, -0.15, 0.15, 0.45].map((sy, idx) => (
          <mesh key={idx} position={[0, sy, 0.06]}>
            <boxGeometry args={[4.7, 0.08, 0.02]} />
            <meshStandardMaterial map={tex.woodCladding} roughness={0.5} />
          </mesh>
        ))}
      </group>

      {/* ================= PEDESTRIAN GATE ================= */}
      <group
        ref={pedGateRef}
        position={[GATE_COORDS.pedestrianOpenMinX, 0.85, GATE_COORDS.frontZ]}
        onClick={(e) => {
          e.stopPropagation();
          toggleGate('pedestrianGate');
        }}
      >
        <mesh position={[1.0, 0, 0]} castShadow>
          <boxGeometry args={[1.95, 1.55, 0.08]} />
          <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.35} />
        </mesh>
        <mesh position={[1.0, 0, 0.05]}>
          <boxGeometry args={[1.65, 1.25, 0.02]} />
          <meshStandardMaterial map={tex.woodCladding} roughness={0.55} />
        </mesh>
      </group>

      {/* InstancedMesh Cypress/Thuja Trees along inside of fence */}
      <InstancedPerimeterTrees />

      {/* Swimming Pool with dynamic waves & LEDs */}
      <AnimatedPool />

      {/* Lawn Sprinklers */}
      <LawnSprinklers active={sprinklers} />

      {/* 4 Physically Mounted Security Cameras */}
      <MountedSecurityCameras />
    </group>
  );
};
