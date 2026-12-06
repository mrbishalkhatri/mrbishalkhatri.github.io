import { SCENES, sceneProgress } from "./storyboard";
import { Button } from "@/components/site/ui";
import { Pause, Play, RotateCcw, SkipForward, MousePointer2, Eye } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  onEvent,
  replay,
  setPaused,
  skipToPlayground,
  startBuild,
  type Phase,
  type Sim,
} from "./sim";

const PHASE_TITLES: Record<Phase, { title: string; sub: string }> = {
  intro: { title: "WEBSITE UNDER CONSTRUCTION", sub: "Something is being built here..." },
  blueprint: { title: "PLANNING THE BLUEPRINT", sub: "Grid detected. Structure taking shape." },
  bugs: { title: "FINDING & FIXING BUGS", sub: "A little detective work." },
  teamwork: { title: "TEAMWORK IN ACTION", sub: "Six workers. One final panel." },
  build: { title: "THE CONSTRUCTION", sub: "The crawlers are assembling the page." },
  details: { title: "THE DETAILS", sub: "Every gap deserves a second look." },
  complete: { title: "BUILD COMPLETE", sub: "All components assembled. Final inspection complete." },
  playground: { title: "FREE WILL ENGAGED", sub: "" },
  loop: { title: "RESETTING", sub: "Back to the blank canvas..." },
};

/** DOM overlay: titles, terminal log, measurement chips and controls. */
export function Hud({ sim, onPortfolio }: { sim: Sim; onPortfolio: () => void }) {
  const [phase, setPhase] = useState<Phase>(sim.phase);
  const [lines, setLines] = useState<string[]>([]);
  const [measure, setMeasure] = useState<string | null>(null);
  const [banner, setBanner] = useState(false);
  const [paused, setPausedUi] = useState(false);
  const progressRef = useRef<HTMLElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const off = onEvent(sim, (e) => {
      if (e.type === "phase") {
        setPhase(e.text as Phase);
        if (e.text === "intro") {
          setLines([]);
          setBanner(false);
          setPausedUi(false);
        }
      }
      if (e.type === "terminal") {
        setLines((prev) => [...prev.slice(-4), e.text]);
      }
      if (e.type === "measure") {
        setMeasure(e.text);
        window.setTimeout(() => setMeasure((m) => (m === e.text ? null : m)), 2200);
      }
      if (e.type === "banner") {
        setBanner(true);
        window.setTimeout(() => setBanner(false), 3200);
      }
    });
    return off;
  }, [sim]);

  // fade overlay follows sim.fade (3D mode; 2D mode has its own)
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (fadeRef.current) fadeRef.current.style.opacity = String(1 - sim.fade);
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${sceneProgress(sim.phase, sim.phaseTime)})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [sim]);

  const t = PHASE_TITLES[phase];

  return (
    <div className="pg-hud">
      <div className="pg-progress" aria-label="Construction progress"><i ref={progressRef} /></div>
      <div ref={fadeRef} className="pg-fade" aria-hidden="true" />

      <div className={`pg-title ${phase === "intro" ? "pg-title-intro" : ""}`} key={phase}>
        <span className="pg-phase-label"><MousePointer2 size={14} /> {phase === "intro" ? "A SMALL TEAM. A BIG BUILD." : `SCENE ${String(SCENES.findIndex((s) => s.phase === phase) + 1).padStart(2, "0")} / 09`}</span><h1>{t.title}</h1>
        <p>{t.sub}</p>
      </div>

      <div className="pg-terminal" aria-live="polite">
        <span className="pg-log-label">CONSTRUCTION LOG</span>
        {lines.map((l, i) => (
          <div key={`${i}-${l}`} className="pg-terminal-line">
            <span className="pg-terminal-prompt">›</span> {l}
          </div>
        ))}
      </div>

      {measure ? <div className="pg-measure">{measure}</div> : null}

      {banner && phase === "complete" ? (
        <div className="pg-banner" role="status">
          <strong>BUILD COMPLETE</strong>
          <span>ALL COMPONENTS ASSEMBLED · FINAL INSPECTION COMPLETE</span>
        </div>
      ) : null}

      <div className="pg-controls">
        <Button type="button" variant="outline" className="pg-btn" onClick={onPortfolio}><Eye size={16} /> PORTFOLIO</Button>
        {phase === "intro" ? (
          <Button type="button" className="pg-btn pg-btn-primary" onClick={() => startBuild(sim)}>
            START THE BUILD
          </Button>
        ) : (
          <>
            <Button
              type="button"
              className="pg-btn"
              onClick={() => {
                const next = !paused;
                setPausedUi(next);
                setPaused(sim, next);
              }}
            >
              {paused ? <Play size={16} /> : <Pause size={16} />}{paused ? "RESUME" : "PAUSE"}
            </Button>
            {["blueprint", "build", "details", "bugs", "teamwork"].includes(phase) ? (
              <Button type="button" className="pg-btn" onClick={() => skipToPlayground(sim)}>
                <SkipForward size={16} /> SKIP
              </Button>
            ) : null}
            <Button
              type="button"
              className="pg-btn"
              disabled={phase === "loop"}
              onClick={() => {
                setPausedUi(false);
                replay(sim);
              }}
            >
              <RotateCcw size={16} /> REPLAY EXPERIENCE
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
