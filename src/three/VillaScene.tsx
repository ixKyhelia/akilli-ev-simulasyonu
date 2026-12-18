import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  EXTERIOR_CAMERA,
  ROOM_CONFIGS,
  SECURITY_CAMERAS,
} from '../config/villaConfig';
import { useVillaStore } from '../store/useVillaStore';
import { publishCameraFrame } from '../services/firebaseSync';
import { Architecture } from './Architecture';
import { InteriorFurniture } from './InteriorFurniture';
import { GardenAndPool } from './GardenAndPool';
import { NeighborhoodAndTraffic } from './NeighborhoodAndTraffic';
import { FamilyAndVehicles } from './FamilyAndVehicles';

function getSkyPalette(hour: number): {
  skyColor: string;
  fogColor: string;
  sunIntensity: number;
  sunColor: string;
  ambientIntensity: number;
  hemiSky: string;
  hemiGround: string;
  isNight: boolean;
  sunAngle: number;
} {
  const h = ((hour % 24) + 24) % 24;
  // Sun angle: 06:00 -> 0 rad (horizon east), 12:00 -> PI/2 (zenith), 18:00 -> PI (horizon west)
  const sunAngle = ((h - 6) / 12) * Math.PI;
  const sunSin = Math.sin(sunAngle);

  const cNight = new THREE.Color('#091124');
  const cDawn = new THREE.Color('#f97316');
  const cDay = new THREE.Color('#7dd3fc');
  const cFogNight = new THREE.Color('#0b1326');
  const cFogDawn = new THREE.Color('#fdba74');
  const cFogDay = new THREE.Color('#bae6fd');

  const sky = new THREE.Color();
  const fog = new THREE.Color();

  if (h >= 5.5 && h < 7.5) {
    const t = (h - 5.5) / 2.0;
    if (t < 0.5) {
      sky.lerpColors(cNight, cDawn, t * 2);
      fog.lerpColors(cFogNight, cFogDawn, t * 2);
    } else {
      sky.lerpColors(cDawn, cDay, (t - 0.5) * 2);
      fog.lerpColors(cFogDawn, cFogDay, (t - 0.5) * 2);
    }
  } else if (h >= 7.5 && h < 17.5) {
    sky.copy(cDay);
    fog.copy(cFogDay);
  } else if (h >= 17.5 && h < 19.5) {
    const t = (h - 17.5) / 2.0;
    if (t < 0.5) {
      sky.lerpColors(cDay, cDawn, t * 2);
      fog.lerpColors(cFogDay, cFogDawn, t * 2);
    } else {
      sky.lerpColors(cDawn, cNight, (t - 0.5) * 2);
      fog.lerpColors(cFogDawn, cFogNight, (t - 0.5) * 2);
    }
  } else {
    sky.copy(cNight);
    fog.copy(cFogNight);
  }

  const isDay = sunSin > 0.05;
  const horizonFade = THREE.MathUtils.smoothstep(Math.abs(sunSin - 0.05), 0.0, 0.16);
  const rawIntensity = isDay
    ? 0.65 + Math.max(0, sunSin) * 1.35
    : 0.38; // Soft moonlight directional light at night
  const sunIntensity = 0.06 + (rawIntensity - 0.06) * horizonFade;

  const sunColor =
    !isDay
      ? '#93c5fd'
      : sunSin < 0.28
        ? '#fdba74'
        : '#fffbeb';

  return {
    skyColor: `#${sky.getHexString()}`,
    fogColor: `#${fog.getHexString()}`,
    sunIntensity,
    sunColor,
    ambientIntensity: isDay ? 0.5 : 0.16,
    hemiSky: isDay ? '#bae6fd' : '#1e293b',
    hemiGround: isDay ? '#3f6212' : '#0f172a',
    isNight: !isDay,
    sunAngle,
  };
}

const DynamicAtmosphere: React.FC = () => {
  const { scene } = useThree();
  const hour = useVillaStore((s) => s.villaState.time.hour);
  const palette = getSkyPalette(hour);
  const bgColorRef = useRef(new THREE.Color('#091124'));

  // Starfield points for night sky
  const starGeo = useMemo(() => {
    const count = 220;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const phi = (((i * 73) % 70) + 12) * (Math.PI / 180);
      const r = 88;
      positions[i * 3] = r * Math.cos(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi);
      positions[i * 3 + 2] = r * Math.cos(phi) * Math.sin(theta);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, []);

  useEffect(() => {
    bgColorRef.current.set(palette.skyColor);
    if (!(scene.background instanceof THREE.Color)) {
      scene.background = bgColorRef.current;
    } else {
      scene.background.copy(bgColorRef.current);
    }
  }, [scene, palette.skyColor]);

  // Calculate sun/moon directional position
  const isDay = !palette.isNight;
  const activeAngle = isDay ? palette.sunAngle : palette.sunAngle + Math.PI;
  const lightX = Math.cos(activeAngle) * 42;
  const lightY = Math.max(10, Math.sin(activeAngle) * 44);
  const lightZ = 18;

  return (
    <>
      <fog attach="fog" args={[palette.fogColor, 48, 128]} />
      <ambientLight intensity={palette.ambientIntensity} />
      <hemisphereLight
        args={[palette.hemiSky, palette.hemiGround, palette.isNight ? 0.2 : 0.45]}
      />

      {/* ONLY shadow-casting light in the entire scene for high FPS */}
      <directionalLight
        position={[lightX, lightY, lightZ]}
        intensity={palette.sunIntensity}
        color={palette.sunColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.04}
        shadow-camera-near={5}
        shadow-camera-far={105}
        shadow-camera-left={-26}
        shadow-camera-right={26}
        shadow-camera-top={26}
        shadow-camera-bottom={-26}
      />

      {/* Visible Sun / Moon disc */}
      <mesh position={[lightX * 1.7, Math.max(14, lightY * 1.7), lightZ * 1.7]}>
        <sphereGeometry args={[isDay ? 2.6 : 1.9, 14, 14]} />
        <meshBasicMaterial color={isDay ? '#fef08a' : '#e2e8f0'} />
      </mesh>

      {/* Night stars */}
      {palette.isNight && (
        <points geometry={starGeo}>
          <pointsMaterial color="#e2e8f0" size={0.55} sizeAttenuation transparent opacity={0.8} />
        </points>
      )}
    </>
  );
};

const SimulationTicker: React.FC = () => {
  const tickSimulation = useVillaStore((s) => s.tickSimulation);
  useFrame((_, delta) => {
    tickSimulation(delta);
  });
  return null;
};

const CameraRig: React.FC = () => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, gl } = useThree();

  const viewMode = useVillaStore((s) => s.viewMode);
  const focusedRoomId = useVillaStore((s) => s.focusedRoomId);
  const activeCctv = useVillaStore((s) => s.activeCctv);

  const desiredPos = useRef(new THREE.Vector3(...EXTERIOR_CAMERA.pos));
  const desiredTarget = useRef(new THREE.Vector3(...EXTERIOR_CAMERA.target));
  const isTransitioning = useRef(true);
  const curPtz = useRef({ pan: 0, tilt: 0 });

  // Pointer drag PTZ rotation when inside CCTV view
  useEffect(() => {
    if (activeCctv === 'none') return;
    const dom = gl.domElement;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      useVillaStore.getState().adjustCctvPtz(dx * 0.004, -dy * 0.004);
    };
    const onPointerUp = () => {
      dragging = false;
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [activeCctv, gl]);

  useEffect(() => {
    if (activeCctv !== 'none') {
      const camCfg = SECURITY_CAMERAS[activeCctv];
      curPtz.current.pan = 0;
      curPtz.current.tilt = 0;
      camera.position.set(...camCfg.camPos);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = camCfg.fov;
        camera.updateProjectionMatrix();
      }
      camera.rotation.order = 'YXZ';
      camera.lookAt(...camCfg.lookAt);
      isTransitioning.current = false;
      return;
    }

    // Restore standard FOV when leaving CCTV
    if (camera instanceof THREE.PerspectiveCamera && camera.fov !== 48) {
      camera.fov = 48;
      camera.updateProjectionMatrix();
    }

    if (focusedRoomId) {
      const room = ROOM_CONFIGS[focusedRoomId];
      desiredPos.current.set(...room.camPos);
      desiredTarget.current.set(...room.target);
      isTransitioning.current = true;
      return;
    }

    if (viewMode === 'ground') {
      desiredPos.current.set(14, 15, 16);
      desiredTarget.current.set(0, 1.0, -1.0);
      isTransitioning.current = true;
    } else if (viewMode === 'upper') {
      desiredPos.current.set(15, 17, 16);
      desiredTarget.current.set(0, 4.2, -1.5);
      isTransitioning.current = true;
    } else {
      desiredPos.current.set(...EXTERIOR_CAMERA.pos);
      desiredTarget.current.set(...EXTERIOR_CAMERA.target);
      isTransitioning.current = true;
    }
  }, [activeCctv, focusedRoomId, viewMode, camera]);

  useFrame((_, delta) => {
    if (activeCctv !== 'none') {
      const camCfg = SECURITY_CAMERAS[activeCctv];
      const { cctvPan, cctvTilt } = useVillaStore.getState();
      const k = Math.min(1, delta * 10);
      curPtz.current.pan = THREE.MathUtils.lerp(curPtz.current.pan, cctvPan, k);
      curPtz.current.tilt = THREE.MathUtils.lerp(curPtz.current.tilt, cctvTilt, k);

      const dir = new THREE.Vector3(
        camCfg.lookAt[0] - camCfg.camPos[0],
        camCfg.lookAt[1] - camCfg.camPos[1],
        camCfg.lookAt[2] - camCfg.camPos[2]
      ).normalize();
      const basePitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.99, 0.99));
      const baseYaw = Math.atan2(-dir.x, -dir.z);

      camera.position.set(...camCfg.camPos);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(
        basePitch + curPtz.current.tilt,
        baseYaw - curPtz.current.pan,
        0
      );
      return;
    }

    if (!isTransitioning.current || !controlsRef.current) return;

    const k = Math.min(1, delta * 5.2);
    camera.position.lerp(desiredPos.current, k);
    controlsRef.current.target.lerp(desiredTarget.current, k);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(desiredPos.current) < 0.08 &&
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.08
    ) {
      isTransitioning.current = false;
    }
  });

  // Dynamic OrbitControls constraints for zero wall clipping inside rooms
  const roomCfg = focusedRoomId ? ROOM_CONFIGS[focusedRoomId] : null;
  const isLockedRoom = Boolean(roomCfg);

  if (activeCctv !== 'none') {
    return null;
  }

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan={!isLockedRoom}
      minDistance={roomCfg ? roomCfg.minDistance : 7.5}
      maxDistance={roomCfg ? roomCfg.maxDistance : 68}
      minPolarAngle={isLockedRoom ? 0.22 : 0.12}
      maxPolarAngle={roomCfg ? roomCfg.maxPolarAngle : Math.PI / 2 - 0.04}
      onStart={() => {
        isTransitioning.current = false;
      }}
    />
  );
};

/**
 * Streams 320x180 JPEG @ 0.5 quality at 1 FPS to Firebase RTDB when mobile requests a camera.
 */
const CameraStreamCapturer: React.FC = () => {
  const { gl, scene } = useThree();
  const mobileCameraRequest = useVillaStore((s) => s.mobileCameraRequest);
  const lastCaptureAt = useRef(0);

  const resources = useMemo(() => {
    const width = 320;
    const height = 180;
    const rt = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });
    const cam = new THREE.PerspectiveCamera(55, width / height, 0.2, 160);
    const pixelBuffer = new Uint8Array(width * height * 4);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    const imageData = ctx.createImageData(width, height);
    return { width, height, rt, cam, pixelBuffer, canvas, ctx, imageData };
  }, []);

  useEffect(() => {
    return () => {
      resources.rt.dispose();
    };
  }, [resources]);

  useFrame(() => {
    if (mobileCameraRequest === 'none') return;
    const now = performance.now();
    if (now - lastCaptureAt.current < 1000) return;
    lastCaptureAt.current = now;

    const cfg = SECURITY_CAMERAS[mobileCameraRequest];
    if (!cfg) return;

    const { width, height, rt, cam, pixelBuffer, canvas, ctx, imageData } = resources;
    cam.fov = cfg.fov;
    cam.position.set(...cfg.camPos);
    cam.lookAt(...cfg.lookAt);
    cam.updateProjectionMatrix();

    // Force roof, upper walls, and ceiling fixtures visible during mobile CCTV render
    const restored: THREE.Object3D[] = [];
    scene.traverse((obj) => {
      if (obj.userData?.cctvForceVisible && !obj.visible) {
        obj.visible = true;
        restored.push(obj);
      }
    });

    const prevTarget = gl.getRenderTarget();
    gl.setRenderTarget(rt);
    gl.clear();
    gl.render(scene, cam);
    gl.readRenderTargetPixels(rt, 0, 0, width, height, pixelBuffer);
    gl.setRenderTarget(prevTarget);

    for (let i = 0; i < restored.length; i++) {
      restored[i].visible = false;
    }

    // Flip WebGL bottom-up rows to Canvas top-down rows
    const rowBytes = width * 4;
    for (let y = 0; y < height; y++) {
      const srcOffset = (height - 1 - y) * rowBytes;
      const dstOffset = y * rowBytes;
      imageData.data.set(pixelBuffer.subarray(srcOffset, srcOffset + rowBytes), dstOffset);
    }
    ctx.putImageData(imageData, 0, 0);

    const base64 = canvas.toDataURL('image/jpeg', 0.5);
    publishCameraFrame(cfg.id, base64);
  });

  return null;
};

export const VillaScene: React.FC = () => {
  return (
    <div className="w-full h-full">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: EXTERIOR_CAMERA.pos, fov: 48, near: 0.2, far: 220 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <DynamicAtmosphere />
        <SimulationTicker />
        <CameraRig />
        <CameraStreamCapturer />

        <Architecture />
        <InteriorFurniture />
        <GardenAndPool />
        <NeighborhoodAndTraffic />
        <FamilyAndVehicles />
      </Canvas>
    </div>
  );
};
