import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Grid, Html, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { Crawler } from "./Crawler";
import { step, type PieceState, type Sim } from "./sim";
import type { PlaygroundPalette } from "./palette";
import { PieceContent } from "./PieceContent";

/** One stepper: advances the sim, then moves the camera. */
function Stepper({ sim, onReady }: { sim: Sim; onReady: () => void }) {
  const { camera, size, pointer, gl } = useThree();
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.6), []);
  const point = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    const record = (event: PointerEvent) => {
      const rect = gl.domElement.getBoundingClientRect();
      pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(pointer, camera);
      if (ray.ray.intersectPlane(plane, point)) {
        Object.assign(sim.pointer, { x: point.x, y: point.y, z: 1.6 });
        sim.pointerIdle = 0; sim.pointerActive = true;
      }
    };
    window.addEventListener("pointermove", record);
    return () => window.removeEventListener("pointermove", record);
  }, [camera, gl, pointer, ray, plane, point, sim]);
  const ready = useRef(false);
  useFrame((_, dt) => {
    step(sim, dt);
    const framing = Math.max(1, 1.35 / (size.width / size.height));
    camera.position.set(sim.camera.pos.x, sim.camera.pos.y, sim.camera.pos.z * framing);
    camera.lookAt(sim.camera.look.x, sim.camera.look.y, sim.camera.look.z);
    if (!ready.current) { ready.current = true; onReady(); }
  });
  return null;
}

/** Invisible plane that reports the visitor's pointer position to the sim. */
function PointerPlane({ sim }: { sim: Sim }) {
  return (
    <mesh
      position={[0, 0, 1.6]}
      onPointerMove={(e) => {
        sim.pointer.x = e.point.x;
        sim.pointer.y = e.point.y;
        sim.pointer.z = 1.6;
        sim.pointerIdle = 0;
        sim.pointerActive = true;
      }}
    >
      <planeGeometry args={[60, 40]} />
      <meshBasicMaterial visible={false} />
    </mesh>
  );
}

function PieceMesh({ piece, sim, palette }: { piece: PieceState; sim: Sim; palette: PlaygroundPalette }) {
  const material = useRef<THREE.MeshStandardMaterial>(null);
  const outline = useRef<THREE.LineBasicMaterial>(null);
  const content = useRef<HTMLDivElement>(null);
  const mesh = useRef<THREE.Group>(null);
  const edges = useMemo(() => {
    const box = new THREE.BoxGeometry(piece.size.x, piece.size.y, piece.size.z);
    const result = new THREE.EdgesGeometry(box);
    box.dispose();
    return result;
  }, [piece.size.x, piece.size.y, piece.size.z]);
  useEffect(() => () => edges.dispose(), [edges]);
  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    m.position.set(piece.pos.x, piece.pos.y, piece.pos.z);
    m.rotation.y = piece.rotY;
    const s = 1 + piece.pulse * 0.12;
    m.scale.set(s, s, s);
    m.visible = piece.opacity > 0.01;
    if (material.current) material.current.opacity = sim.phase === "blueprint" ? 0.06 : piece.opacity * 0.92;
    if (outline.current) {
      outline.current.opacity = Math.min(0.7, piece.opacity);
      outline.current.color.set(piece.diagnostic === "warning" ? palette.warning : piece.diagnostic === "approved" ? palette.accent : palette.primary);
    }
    if (content.current) {
      content.current.dataset["blueprint"] = String(sim.phase === "blueprint");
      content.current.style.opacity = String(piece.opacity);
      content.current.style.pointerEvents = piece.placed ? "auto" : "none";
    }
  });
  return (
    <group ref={mesh}>
      <mesh>
        <boxGeometry args={[piece.size.x, piece.size.y, piece.size.z]} />
        <meshStandardMaterial
          ref={material}
          color={palette.surface}
          roughness={0.35}
          metalness={0.4}
          transparent
          opacity={0.92}
          emissive={palette.primary}
          emissiveIntensity={0.06}
        />
      </mesh>
      {/* construction outline */}
      <lineSegments geometry={edges} scale={1.02}>
        <lineBasicMaterial ref={outline} color={palette.primary} transparent opacity={0.4} />
      </lineSegments>
      <Html transform position={[0, 0, piece.size.z / 2 + 0.02]} distanceFactor={10}>
        <div ref={content} className="pg-piece-content" style={{ width: piece.size.x * 40, height: piece.size.y * 40 }}><PieceContent id={piece.id} /></div>
      </Html>
    </group>
  );
}

/** Slow-drifting dust particles for depth. */
function Particles({ palette }: { palette: PlaygroundPalette }) {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 30;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 18;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 10 - 2;
    }
    return arr;
  }, []);
  useFrame((state) => {
    if (ref.current) ref.current.rotation.y = state.clock.elapsedTime * 0.01;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color={palette.grid} size={0.05} sizeAttenuation transparent opacity={0.7} />
    </points>
  );
}

export function PlaygroundScene({ sim, onReady, palette }: { sim: Sim; onReady: () => void; palette: PlaygroundPalette }) {
  return (
    <Canvas
      camera={{ position: [0, 0.5, 13], fov: 50 }}
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true }}
    >
      <color attach="background" args={[palette.background]} />
      <fog attach="fog" args={[palette.background, 14, 30]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[5, 8, 6]} intensity={1.1} color={palette.eye} />
      <pointLight position={[-6, 2, 4]} intensity={6} color={palette.primary} />
      <pointLight position={[6, -2, 4]} intensity={5} color={palette.secondary} />
      <Environment resolution={64}>
        <Lightformer intensity={2} position={[0, 5, 0]} scale={[10, 10, 1]} />
        <Lightformer intensity={1} color={palette.lens} position={[-5, 1, -1]} rotation-y={Math.PI / 2} scale={[20, 1, 1]} />
      </Environment>

      <Grid
        position={[0, -5, -1]}
        args={[40, 40]}
        cellSize={1}
        cellColor={palette.grid}
        sectionSize={5}
        sectionColor={palette.grid}
        fadeDistance={26}
        fadeStrength={2}
        infiniteGrid
      />

      <Particles palette={palette} />
      <PointerPlane sim={sim} />
      <Stepper sim={sim} onReady={onReady} />

      {sim.pieces.map((p: PieceState) => (
        <PieceMesh key={p.id} piece={p} sim={sim} palette={palette} />
      ))}
      {sim.crawlers.map((c) => (
        <Crawler key={c.id} state={c} palette={palette} />
      ))}
    </Canvas>
  );
}
