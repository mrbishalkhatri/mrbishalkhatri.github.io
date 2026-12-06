import { useEffect, useRef } from "react";
import { step, type CrawlerTool, type Sim } from "./sim";
import type { PlaygroundPalette } from "./palette";
import { PieceContent } from "./PieceContent";

/**
 * Lightweight 2D mode for mobile / low-power devices.
 * Runs the SAME simulation as the 3D scene — same colors, roles and
 * behaviors — but draws crawlers as SVG and pieces as DOM elements,
 * updating transforms directly each frame (no React re-renders).
 */

/** World → stage percentage mapping. World x ∈ [-9, 9], y ∈ [-5.5, 4.5]. */
function toStage(x: number, y: number) {
  return { left: 50 + x * 5.2, top: 46 - y * 8.2 };
}

function tools(palette: PlaygroundPalette): Record<CrawlerTool, React.ReactNode> { return {
  grip: <path d="M34 22 a6 6 0 0 0 12 0" fill="none" stroke={palette.component} strokeWidth="4" />,
  ruler: <rect x="34" y="18" width="5" height="22" rx="1" fill={palette.ruler} />,
  letters: <g><rect x="28" y="17" width="23" height="24" rx="3" fill={palette.typography} stroke={palette.chrome} /><text x="30" y="34" fontSize="15" fill={palette.eye}>Aa</text></g>,
  blueprint: <g><rect x="28" y="16" width="22" height="26" rx="2" fill={palette.layout} stroke={palette.lens} /><path d="M31 23 h15 M31 29 h8 M31 35 h15" stroke={palette.lens} fill="none" /></g>,
  magnifier: <g><circle cx="42" cy="34" r="6" fill={palette.lens} stroke={palette.chrome} strokeWidth="2.5" /><line x1="40" y1="20" x2="41" y2="28" stroke={palette.metal} strokeWidth="3" /></g>,
  headphones: null,
}; }

function CrawlerSvg({ color, tool, palette }: { color: string; tool: CrawlerTool; palette: PlaygroundPalette }) {
  const metal = palette.metal;
  const chrome = palette.chrome;
  return (
    <svg viewBox="-50 -80 100 170" className="pg-crawler-svg" aria-hidden="true">
      {/* mechanical legs with knee joints and feet */}
      <g className="pg-leg-l"><line x1="-10" y1="40" x2="-12" y2="52" stroke={color} strokeWidth="5" strokeLinecap="round" /><circle cx="-12" cy="52" r="3.4" fill={chrome} /><line x1="-12" y1="52" x2="-13" y2="62" stroke={metal} strokeWidth="4" /><rect x="-20" y="61" width="14" height="5" rx="2" fill={metal} stroke={color} strokeWidth="1" /></g>
      <g className="pg-leg-r"><line x1="12" y1="40" x2="14" y2="52" stroke={color} strokeWidth="5" strokeLinecap="round" /><circle cx="14" cy="52" r="3.4" fill={chrome} /><line x1="14" y1="52" x2="15" y2="62" stroke={metal} strokeWidth="4" /><rect x="8" y="61" width="14" height="5" rx="2" fill={metal} stroke={color} strokeWidth="1" /></g>
      {/* articulated arms */}
      {tool === "grip" ? <g><rect x="-48" y="17" width="22" height="17" rx="2" fill={metal} stroke={color} /><path d="M-42 17 v-5 h10 v5" fill="none" stroke={chrome} strokeWidth="2" /></g> : null}
      <g className="pg-arm-l"><circle cx="-24" cy="2" r="4.5" fill={metal} /><line x1="-24" y1="2" x2="-32" y2="12" stroke={color} strokeWidth="4.5" strokeLinecap="round" /><circle cx="-32" cy="12" r="3" fill={chrome} /><line x1="-32" y1="12" x2="-36" y2="22" stroke={metal} strokeWidth="3.5" /><path d="M-39 24 l3 -2 l3 2" stroke={chrome} strokeWidth="2" fill="none" /></g>
      <g className="pg-arm-r"><circle cx="26" cy="6" r="4.5" fill={metal} /><line x1="26" y1="6" x2="34" y2="14" stroke={color} strokeWidth="4.5" strokeLinecap="round" /><circle cx="34" cy="14" r="3" fill={chrome} />{tools(palette)[tool]}</g>
      {tool === "headphones" ? <g><path d="M-20 -28 Q-20 -56 6 -55 Q32 -52 30 -21" fill="none" stroke={color} strokeWidth="5" /><rect x="-25" y="-34" width="8" height="18" rx="3" fill={chrome} /><rect x="27" y="-30" width="8" height="18" rx="3" fill={chrome} /></g> : null}
      {/* antenna */}
      <line x1="-14" y1="-8" x2="-20" y2="-24" stroke={chrome} strokeWidth="1.5" /><circle cx="-20" cy="-25" r="2.6" fill={color} />
      {/* arrow-pointer chassis */}
      <path d="M0 -62 L36 -4 L16 -6 L28 34 L12 40 L0 6 L-20 30 L-32 20 L-10 -2 L-30 4 Z" fill={color} stroke={palette.chrome} strokeWidth="3" strokeLinejoin="round" />
      <path d="M0 -48 L26 -8 L-6 -2 Z" fill={palette.lens} />
      {/* visor + eyes */}
      <rect x="-14" y="-40" width="38" height="20" rx="10" fill={palette.pupil} transform="rotate(10 5 -30)" />
      <circle cx="-2" cy="-30" r="7.5" fill={palette.eye} stroke={chrome} strokeWidth="1.2" />
      <circle cx="14" cy="-26" r="7.5" fill={palette.eye} stroke={chrome} strokeWidth="1.2" />
      <circle cx="-1" cy="-29" r="3.2" fill={palette.pupil} className="pg-pupil" />
      <circle cx="15" cy="-25" r="3.2" fill={palette.pupil} className="pg-pupil" />
    </svg>
  );
}

export function Playground2D({ sim, onReady, palette }: { sim: Sim; onReady: () => void; palette: PlaygroundPalette }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const pieceRefs = useRef<Array<HTMLDivElement | null>>([]);
  const crawlerRefs = useRef<Array<HTMLDivElement | null>>([]);
  const fadeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let readyFired = false;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      step(sim, dt);

      sim.pieces.forEach((p, i) => {
        const el = pieceRefs.current[i];
        if (!el) return;
        const { left, top } = toStage(p.pos.x, p.pos.y);
        const s = 1 + p.pulse * 0.12;
        el.style.left = `${left}%`;
        el.style.top = `${top}%`;
        el.style.transform = `translate(-50%, -50%) rotate(${p.rotY * 0.15}rad) scale(${s})`;
        el.style.opacity = String(p.opacity);
        el.dataset["blueprint"] = String(sim.phase === "blueprint");
        el.dataset["diagnostic"] = p.diagnostic;
        el.style.pointerEvents = p.placed ? "auto" : "none";
      });

      sim.crawlers.forEach((c, i) => {
        const el = crawlerRefs.current[i];
        if (!el) return;
        const { left, top } = toStage(c.pos.x, c.pos.y);
        const bob = Math.abs(Math.sin(c.bob * 5)) * 3;
        el.style.left = `${left}%`;
        el.style.top = `${top}%`;
        el.style.transform = `translate(-50%, -50%) rotate(${Math.max(-0.15, Math.min(0.15, -c.vel.x * 0.035))}rad) translateY(${-bob}px)`;
        el.dataset["mode"] = sim.running ? c.mode : "idle";
        for (const pupil of el.querySelectorAll<SVGElement>(".pg-pupil")) {
          pupil.style.transform = `translate(${Math.max(-2, Math.min(2, c.vel.x))}px, ${-Math.max(-2, Math.min(2, c.vel.y))}px)`;
        }
      });

      if (fadeRef.current) fadeRef.current.style.opacity = String(1 - sim.fade);
      if (!readyFired) {
        readyFired = true;
        onReady();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [sim, onReady]);

  // pointer (mouse or touch drag) → world coords
  const onPointerMove = (e: React.PointerEvent) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = ((e.clientX - rect.left) / rect.width - 0.5) / 0.052;
    const py = -(((e.clientY - rect.top) / rect.height) * 100 - 46) / 8.2;
    sim.pointer.x = px;
    sim.pointer.y = py;
    sim.pointer.z = 1.6;
    sim.pointerIdle = 0;
    sim.pointerActive = true;
  };

  return (
    <div ref={stageRef} className="pg-stage" onPointerMove={onPointerMove} onPointerDown={onPointerMove}>
      <div className="pg-grid-bg" aria-hidden="true" />
      {sim.pieces.map((p, i) => (
        <div
          key={p.id}
          ref={(el) => {
            pieceRefs.current[i] = el;
          }}
          className="pg-piece"
          style={{
            width: `${p.size.x * 5.2}%`,
            height: `${p.size.y * 8.2}%`,
            opacity: 0,
          }}
        >
          <PieceContent id={p.id} />
        </div>
      ))}
      {sim.crawlers.map((c, i) => (
        <div
          key={c.id}
          ref={(el) => {
            crawlerRefs.current[i] = el;
          }}
          className="pg-crawler"
        >
          <CrawlerSvg color={c.color} tool={c.tool} palette={palette} />
        </div>
      ))}
      <div ref={fadeRef} className="pg-fade" aria-hidden="true" />
    </div>
  );
}
