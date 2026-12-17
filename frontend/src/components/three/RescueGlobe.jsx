import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import land from './landDots.json';

const RAD = Math.PI / 180;
const INDIA = { lng: 79, lat: 18 };

function toVec(lng, lat, r = 1) {
  const phi = (90 - lat) * RAD;
  const theta = (lng + 180) * RAD;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
}

function placeOnSurface(obj, [lng, lat], r) {
  obj.position.copy(toVec(lng, lat, r));
  obj.lookAt(obj.position.clone().multiplyScalar(2));
}

function Land() {
  const ref = useRef();
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    land.forEach((p, i) => { placeOnSurface(o, p, 1.006); o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix); });
    ref.current.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, land.length]} frustumCulled={false}>
      <circleGeometry args={[0.0125, 6]} />
      <meshStandardMaterial color="#9be8bf" emissive="#2c8a5a" emissiveIntensity={0.5} roughness={0.6} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

function Rescue({ lng, lat, phase }) {
  const group = useRef();
  const ring = useRef();
  useLayoutEffect(() => placeOnSurface(group.current, [lng, lat], 1.015), [lng, lat]);
  useFrame(({ clock }) => {
    const t = (clock.elapsedTime * 0.55 + phase) % 1;
    ring.current.scale.setScalar(1 + t * 3.2);
    ring.current.material.opacity = 0.7 * (1 - t);
  });
  return (
    <group ref={group}>
      <mesh><circleGeometry args={[0.016, 20]} /><meshBasicMaterial color={[3.2, 1.7, 0.35]} toneMapped={false} /></mesh>
      <mesh ref={ring}><ringGeometry args={[0.018, 0.023, 32]} /><meshBasicMaterial color={[2, 1.1, 0.25]} transparent toneMapped={false} depthWrite={false} /></mesh>
    </group>
  );
}

function Globe({ points }) {
  const spin = useRef();
  const tilt = useRef();
  const base = -(INDIA.lng + 90) * RAD;
  // Several donations can share one rounded cell; one light per cell is enough.
  const unique = useMemo(() => [...new Map(points.map((p) => [`${p.lng},${p.lat}`, p])).values()].slice(0, 60), [points]);
  useFrame(({ clock, pointer }, dt) => {
    // Sways instead of spinning fully, so India and the live points stay in view.
    spin.current.rotation.y = base + Math.sin(clock.elapsedTime * 0.2) * 0.32;
    const k = 1 - Math.exp(-dt * 3);
    tilt.current.rotation.x += (INDIA.lat * RAD - pointer.y * 0.16 - tilt.current.rotation.x) * k;
    tilt.current.rotation.y += (pointer.x * 0.22 - tilt.current.rotation.y) * k;
  });
  return (
    <group ref={tilt} rotation-x={INDIA.lat * RAD}>
      <group ref={spin} rotation-y={base}>
        <mesh><icosahedronGeometry args={[1, 9]} /><meshStandardMaterial color="#0f5a36" roughness={0.75} metalness={0.1} flatShading /></mesh>
        <Land />
        {unique.map((p, i) => <Rescue key={`${p.lng},${p.lat}`} lng={p.lng} lat={p.lat} phase={(i * 0.37) % 1} />)}
      </group>
      <mesh scale={1.14}>
        <sphereGeometry args={[1, 48, 48]} />
        <shaderMaterial
          transparent
          side={THREE.BackSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          vertexShader="varying vec3 n; void main(){ n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }"
          fragmentShader="varying vec3 n; void main(){ float i = smoothstep(0., .5, -n.z); gl_FragColor = vec4(.35,.85,.58,1.) * i * i * .55; }"
        />
      </mesh>
    </group>
  );
}

/** Tells the parent when something has really been drawn. */
function FirstFrame({ onReady }) {
  const frames = useRef(0);
  useFrame(() => { frames.current += 1; if (frames.current === 3) onReady?.(); });
  return null;
}

export default function RescueGlobe({ points, active = true, onReady }) {
  return (
    <Canvas
      dpr={[1, 1.6]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: [0, 0, 3.5], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      eventSource={document.documentElement}
      eventPrefix="client"
      style={{ pointerEvents: 'none' }}
    >
      <ambientLight intensity={0.75} />
      <directionalLight position={[-3, 3, 4]} intensity={2.6} color="#fff3d6" />
      <pointLight position={[3, -1, 2]} intensity={5} color="#4cc98a" />
      <FirstFrame onReady={onReady} />
      <Suspense fallback={null}>
        <Globe points={points} />
        <EffectComposer multisampling={4}><Bloom luminanceThreshold={1} intensity={0.9} mipmapBlur /></EffectComposer>
      </Suspense>
    </Canvas>
  );
}
