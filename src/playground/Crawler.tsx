import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { CrawlerState, CrawlerTool } from "./sim";
import type { PlaygroundPalette } from "./palette";

/** Classic mouse-pointer arrow outline, tip pointing +Y. */
function cursorShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 1.0);
  s.lineTo(0.44, 0.02);
  s.lineTo(0.18, -0.02);
  s.lineTo(0.34, -0.54);
  s.lineTo(0.14, -0.64);
  s.lineTo(-0.02, -0.22);
  s.lineTo(-0.26, -0.48);
  s.lineTo(-0.4, -0.36);
  s.lineTo(-0.12, 0.04);
  s.lineTo(-0.34, 0.12);
  s.closePath();
  return s;
}

function Tool({ tool, color, palette }: { tool: CrawlerTool; color: string; palette: PlaygroundPalette }) {
  const METAL = { color: palette.metal, metalness: 0.85, roughness: 0.28 };
  const CHROME = { color: palette.chrome, metalness: 1, roughness: 0.18 };
  switch (tool) {
    case "ruler":
      return (
        <group position={[0, -0.12, 0.05]} rotation={[0, 0, Math.PI / 2]}>
          <mesh><boxGeometry args={[0.42, 0.07, 0.02]} /><meshStandardMaterial color={palette.ruler} roughness={0.5} /></mesh>
          {[-0.15, -0.05, 0.05, 0.15].map((x) => (
            <mesh key={x} position={[x, 0.025, 0.012]}><boxGeometry args={[0.008, 0.03, 0.005]} /><meshBasicMaterial color={palette.pupil} /></mesh>
          ))}
        </group>
      );
    case "magnifier":
      return (
        <group position={[0, -0.16, 0.05]}>
          <mesh position={[0, -0.08, 0]}><torusGeometry args={[0.09, 0.016, 8, 24]} /><meshStandardMaterial {...CHROME} /></mesh>
          <mesh position={[0, -0.08, 0]}><circleGeometry args={[0.08, 20]} /><meshPhysicalMaterial color={palette.lens} transmission={0.6} transparent opacity={0.45} roughness={0} /></mesh>
          <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.014, 0.014, 0.1, 8]} /><meshStandardMaterial {...METAL} /></mesh>
        </group>
      );
    case "blueprint":
      return <group position={[0, -0.14, 0.12]}>
        <mesh><boxGeometry args={[0.28, 0.22, 0.035]} /><meshStandardMaterial color={palette.layout} emissive={palette.layout} emissiveIntensity={0.6} /></mesh>
        <mesh position={[0, 0, 0.025]}><planeGeometry args={[0.22, 0.16]} /><meshBasicMaterial color={palette.lens} wireframe /></mesh>
        <mesh position={[0, 0.18, 0]}><boxGeometry args={[0.4, 0.24, 0.01]} /><meshBasicMaterial color={palette.layout} wireframe transparent opacity={0.45} /></mesh>
      </group>;
    case "letters":
      return <LetterTiles color={color} palette={palette} />;
    case "headphones":
      return null;
    default:
      // magnetic grip: red/chrome horseshoe
      return (
        <group position={[0, -0.1, 0.05]} rotation={[0, 0, Math.PI]}>
          <mesh><torusGeometry args={[0.06, 0.022, 8, 16, Math.PI]} /><meshStandardMaterial color={palette.component} metalness={0.5} roughness={0.3} /></mesh>
          <mesh position={[-0.06, -0.02, 0]}><boxGeometry args={[0.045, 0.03, 0.045]} /><meshStandardMaterial {...CHROME} /></mesh>
          <mesh position={[0.06, -0.02, 0]}><boxGeometry args={[0.045, 0.03, 0.045]} /><meshStandardMaterial {...CHROME} /></mesh>
        </group>
      );
  }
}

function LetterTiles({ color, palette }: { color: string; palette: PlaygroundPalette }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = palette.typography; ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = palette.eye; ctx.font = "bold 70px Georgia"; ctx.fillText("Aa", 8, 86);
    }
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }, [palette]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <group position={[0.06, -0.18, 0.1]}>
    <mesh rotation={[0, 0, -0.2]}><boxGeometry args={[0.27, 0.24, 0.025]} /><meshStandardMaterial color={color} /></mesh>
    <mesh position={[0, 0, 0.02]}><planeGeometry args={[0.25, 0.22]} /><meshBasicMaterial map={texture} /></mesh>
    <mesh position={[0.18, 0.2, 0]} rotation={[0, 0, 0.3]}><boxGeometry args={[0.13, 0.14, 0.02]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3} /></mesh>
  </group>;
}

/** Articulated arm: shoulder → upper → elbow → forearm → claw (+ optional tool). */
function Arm({ side, color, shoulder, elbow, tool, toolColor, palette }: {
  side: 1 | -1;
  color: string;
  shoulder: React.RefObject<THREE.Group | null>;
  elbow: React.RefObject<THREE.Group | null>;
  tool?: CrawlerTool;
  toolColor?: string;
  palette: PlaygroundPalette;
}) {
  const METAL = { color: palette.metal, metalness: 0.85, roughness: 0.28 };
  const CHROME = { color: palette.chrome, metalness: 1, roughness: 0.18 };
  return (
    <group ref={shoulder} position={[side * 0.34, 0.08, 0.02]}>
      <mesh><sphereGeometry args={[0.065, 12, 12]} /><meshStandardMaterial {...METAL} /></mesh>
      <mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.032, 0.12, 4, 8]} /><meshStandardMaterial color={color} metalness={0.3} roughness={0.3} /></mesh>
      <group ref={elbow} position={[0, -0.2, 0]}>
        <mesh><sphereGeometry args={[0.045, 10, 10]} /><meshStandardMaterial {...CHROME} /></mesh>
        <mesh position={[0, -0.09, 0]}><capsuleGeometry args={[0.028, 0.1, 4, 8]} /><meshStandardMaterial {...METAL} /></mesh>
        <group position={[0, -0.18, 0]}>
          <mesh position={[-0.025, -0.02, 0]} rotation={[0, 0, 0.35]}><boxGeometry args={[0.02, 0.06, 0.03]} /><meshStandardMaterial {...CHROME} /></mesh>
          <mesh position={[0.025, -0.02, 0]} rotation={[0, 0, -0.35]}><boxGeometry args={[0.02, 0.06, 0.03]} /><meshStandardMaterial {...CHROME} /></mesh>
          {tool ? <Tool palette={palette} tool={tool} color={toolColor ?? color} /> : null}
        </group>
      </group>
    </group>
  );
}

/** Mechanical leg: hip → thigh → knee → shin → flat foot. */
function Leg({ x, color, hip, knee, palette }: {
  x: number;
  color: string;
  hip: React.RefObject<THREE.Group | null>;
  knee: React.RefObject<THREE.Group | null>;
  palette: PlaygroundPalette;
}) {
  const METAL = { color: palette.metal, metalness: 0.85, roughness: 0.28 };
  const CHROME = { color: palette.chrome, metalness: 1, roughness: 0.18 };
  return (
    <group ref={hip} position={[x, -0.5, 0]}>
      <mesh><sphereGeometry args={[0.055, 10, 10]} /><meshStandardMaterial {...METAL} /></mesh>
      <mesh position={[0, -0.08, 0]}><cylinderGeometry args={[0.03, 0.026, 0.13, 8]} /><meshStandardMaterial color={color} metalness={0.3} roughness={0.3} /></mesh>
      <group ref={knee} position={[0, -0.16, 0]}>
        <mesh><sphereGeometry args={[0.04, 10, 10]} /><meshStandardMaterial {...CHROME} /></mesh>
        <mesh position={[0, -0.07, 0]}><cylinderGeometry args={[0.024, 0.02, 0.12, 8]} /><meshStandardMaterial {...METAL} /></mesh>
        <mesh position={[0, -0.14, 0.04]}><boxGeometry args={[0.1, 0.035, 0.16]} /><meshStandardMaterial {...METAL} /></mesh>
        <mesh position={[0, -0.155, 0.04]}><boxGeometry args={[0.11, 0.01, 0.17]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6} /></mesh>
      </group>
    </group>
  );
}

/**
 * Miniature robotic cursor worker: glossy arrow-pointer chassis, visor eyes,
 * articulated arms with grippers + a signature tool, mechanical legs.
 * Reads pose and current action from the sim every frame.
 */
export function Crawler({ state, palette }: { state: CrawlerState; palette: PlaygroundPalette }) {
  const METAL = { color: palette.metal, metalness: 0.85, roughness: 0.28 };
  const CHROME = { color: palette.chrome, metalness: 1, roughness: 0.18 };
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const pupilL = useRef<THREE.Mesh>(null);
  const pupilR = useRef<THREE.Mesh>(null);
  const lidL = useRef<THREE.Mesh>(null);
  const lidR = useRef<THREE.Mesh>(null);
  const antenna = useRef<THREE.Group>(null);
  const shL = useRef<THREE.Group>(null);
  const shR = useRef<THREE.Group>(null);
  const elL = useRef<THREE.Group>(null);
  const elR = useRef<THREE.Group>(null);
  const hipL = useRef<THREE.Group>(null);
  const hipR = useRef<THREE.Group>(null);
  const knL = useRef<THREE.Group>(null);
  const knR = useRef<THREE.Group>(null);

  const geometry = useMemo(
    () =>
      new THREE.ExtrudeGeometry(cursorShape(), {
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.07,
        bevelSize: 0.06,
        bevelSegments: 3,
      }),
    [],
  );
  const seam = useMemo(() => new THREE.EdgesGeometry(new THREE.ShapeGeometry(cursorShape())), []);
  useEffect(() => () => { geometry.dispose(); seam.dispose(); }, [geometry, seam]);

  useFrame(() => {
    const g = group.current;
    const b = body.current;
    if (!g || !b) return;
    g.position.set(state.pos.x, state.pos.y, state.pos.z);
    g.rotation.y = Math.sin(state.heading) * 0.45;
    g.rotation.z = Math.max(-0.12, Math.min(0.12, -state.vel.x * 0.025));
    const walk = Math.min(1, Math.hypot(state.vel.x, state.vel.y) / 2);
    const a = state.action;
    const m = state.mode;
    // slightly imperfect gait: per-bot jitter wobble
    const wob = Math.sin(state.bob * 3.1 + state.jitter * 7) * 0.04 * state.jitter;
    b.position.y = Math.abs(Math.sin(state.bob * 5)) * 0.08 * (0.25 + walk);
    b.rotation.x = Math.sin(state.bob * 2.2) * 0.06 + (m === "inspect" ? a * 0.25 : 0);
    b.rotation.y = wob + (m === "celebrate" ? Math.sin(state.bob * 6) * 0.4 : 0);

    // eyes track motion; inspect squints
    const look = Math.max(-1, Math.min(1, state.vel.x * 0.4));
    const lookY = Math.max(-1, Math.min(1, state.vel.y * 0.4));
    for (const p of [pupilL.current, pupilR.current]) {
      if (!p) continue;
      p.position.x = (p.userData["bx"] as number) + look * 0.04;
      p.position.y = (p.userData["by"] as number) + lookY * 0.04;
    }
    const blink = Math.sin(state.bob * 0.9 + state.jitter * 11) > 0.985 ? 1 : 0;
    const lid = Math.max(blink, m === "inspect" ? a * 0.45 : 0);
    for (const l of [lidL.current, lidR.current]) if (l) l.scale.y = 0.05 + lid;
    if (antenna.current) antenna.current.rotation.z = Math.sin(state.bob * 4) * 0.25 * (0.3 + walk);

    // legs: alternating knee-bent stride
    const stride = Math.sin(state.bob * 8) * (0.15 + walk * 0.7);
    if (hipL.current) hipL.current.rotation.x = stride;
    if (hipR.current) hipR.current.rotation.x = -stride;
    if (knL.current) knL.current.rotation.x = Math.max(0, -stride) * 1.2;
    if (knR.current) knR.current.rotation.x = Math.max(0, stride) * 1.2;

    // arms by action
    const swing = Math.sin(state.bob * 8) * (0.2 + walk * 0.4);
    let lS = -swing * 0.7, rS = swing * 0.7, lE = 0.2, rE = 0.2, lZ = 0, rZ = 0;
    if (m === "carry" || m === "follow") { lS = rS = -2.4 * a; lE = rE = -0.4 * a; }
    else if (m === "press") { rS = -1.5 * a; rE = -0.1; lS = -0.3; }
    else if (m === "inspect") { rS = -1.2 * a; rE = -0.9 * a; rZ = 0.3 * a; }
    else if (m === "celebrate") { lZ = -2.4; rZ = 2.4; lS = rS = Math.sin(state.bob * 10) * 0.3; }
    if (shL.current) { shL.current.rotation.x = lS; shL.current.rotation.z = lZ; }
    if (shR.current) { shR.current.rotation.x = rS; shR.current.rotation.z = rZ; }
    if (elL.current) elL.current.rotation.x = lE;
    if (elR.current) elR.current.rotation.x = rE;
  });

  return (
    <group ref={group} scale={0.62}>
      <group ref={body}>
        {state.id === "component" ? <group position={[-0.42, -0.25, 0.05]}>
          <mesh><boxGeometry args={[0.23, 0.17, 0.15]} /><meshStandardMaterial color={palette.metal} metalness={0.6} /></mesh>
          <mesh position={[0, 0.1, 0]}><torusGeometry args={[0.045, 0.012, 6, 12, Math.PI]} /><meshStandardMaterial color={state.color} /></mesh>
        </group> : null}
        {state.id === "inspector" ? <mesh position={[-0.4, -0.17, 0.12]}><boxGeometry args={[0.1, 0.17, 0.025]} /><meshStandardMaterial color={palette.inspector} emissive={palette.inspector} emissiveIntensity={0.3} /></mesh> : null}
        {state.id === "explorer" ? <group position={[0.05, 0.44, 0.12]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.28, 0.035, 8, 20, Math.PI]} /><meshStandardMaterial color={state.color} metalness={0.6} /></mesh>
          {[-0.25, 0.28].map((x) => <mesh key={x} position={[x, 0, 0]}><boxGeometry args={[0.09, 0.18, 0.12]} /><meshStandardMaterial color={palette.chrome} /></mesh>)}
        </group> : null}
        {state.id === "spacing" ? <mesh position={[0.05, 0.44, 0.29]}><boxGeometry args={[0.43, 0.035, 0.03]} /><meshStandardMaterial color={state.color} /></mesh> : null}

        {/* glossy arrow chassis */}
        <mesh geometry={geometry} position={[0, 0, -0.12]}>
          <meshPhysicalMaterial color={state.color} roughness={0.2} metalness={0.25} clearcoat={1} clearcoatRoughness={0.12} emissive={state.color} emissiveIntensity={0.22} />
        </mesh>
        {/* panel seam + back plate */}
        <lineSegments geometry={seam} position={[0, 0, 0.2]} scale={0.78}>
          <lineBasicMaterial color={palette.pupil} transparent opacity={0.55} />
        </lineSegments>
        <mesh position={[0.02, -0.1, -0.15]}><boxGeometry args={[0.32, 0.26, 0.06]} /><meshStandardMaterial {...METAL} /></mesh>
        {/* visor band holding the eyes */}
        <mesh position={[0.05, 0.44, 0.16]} rotation={[0, 0, 0.18]}>
          <capsuleGeometry args={[0.13, 0.22, 4, 12]} />
          <meshPhysicalMaterial color={palette.pupil} metalness={0.6} roughness={0.15} clearcoat={1} />
        </mesh>
        {([[-0.06, 0.42], [0.16, 0.46]] as const).map(([x, y], i) => (
          <group key={i}>
            <mesh position={[x, y, 0.22]}><sphereGeometry args={[0.1, 18, 18]} /><meshStandardMaterial color={palette.eye} roughness={0.1} emissive={palette.lens} emissiveIntensity={0.15} /></mesh>
            <mesh position={[x, y, 0.235]}><torusGeometry args={[0.1, 0.012, 6, 24]} /><meshStandardMaterial {...CHROME} /></mesh>
            <mesh ref={i === 0 ? lidL : lidR} position={[x, y + 0.07, 0.3]} scale={[1, 0.05, 1]}>
              <boxGeometry args={[0.21, 0.12, 0.02]} /><meshStandardMaterial color={state.color} metalness={0.4} roughness={0.3} />
            </mesh>
          </group>
        ))}
        <mesh ref={pupilL} position={[-0.06, 0.42, 0.31]} userData={{ bx: -0.06, by: 0.42 }}>
          <sphereGeometry args={[0.042, 12, 12]} /><meshBasicMaterial color={palette.pupil} />
        </mesh>
        <mesh ref={pupilR} position={[0.16, 0.46, 0.31]} userData={{ bx: 0.16, by: 0.46 }}>
          <sphereGeometry args={[0.042, 12, 12]} /><meshBasicMaterial color={palette.pupil} />
        </mesh>
        {/* antenna sensor */}
        <group ref={antenna} position={[-0.22, 0.2, 0]}>
          <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.008, 0.008, 0.2, 6]} /><meshStandardMaterial {...CHROME} /></mesh>
          <mesh position={[0, 0.22, 0]}><sphereGeometry args={[0.03, 10, 10]} /><meshBasicMaterial color={state.color} toneMapped={false} /></mesh>
        </group>
        <Arm palette={palette} side={-1} color={state.color} shoulder={shL} elbow={elL} />
        <Arm palette={palette} side={1} color={state.color} shoulder={shR} elbow={elR} tool={state.tool} />
        <Leg palette={palette} x={-0.12} color={state.color} hip={hipL} knee={knL} />
        <Leg palette={palette} x={0.14} color={state.color} hip={hipR} knee={knR} />
      </group>
    </group>
  );
}
