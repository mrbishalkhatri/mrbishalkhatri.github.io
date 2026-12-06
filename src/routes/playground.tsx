import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createSim, seekStory, step, type Sim } from "@/playground/sim";
import { Playground2D } from "@/playground/Playground2D";
import { resolvePlaygroundPalette, type PlaygroundPalette } from "@/playground/palette";
import { sceneProgress } from "@/playground/storyboard";
import { Hud } from "@/playground/Hud";
import { PortfolioView } from "@/playground/PortfolioView";
import { Button, ButtonLink } from "@/components/site/ui";

const PlaygroundScene = lazy(() => import("@/playground/PlaygroundScene").then((m) => ({ default: m.PlaygroundScene })));

export const Route = createFileRoute("/playground")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "QA Playground — Watch a Website Build Itself | Bishal Khatri" },
      {
        name: "description",
        content:
          "An interactive 3D experience where tiny cursor creatures assemble, test and perfect a website — then come alive. Built with Three.js by Bishal Khatri.",
      },
      { property: "og:title", content: "QA Playground — Watch a Website Build Itself" },
      {
        property: "og:description",
        content:
          "Tiny living cursor crawlers construct a website from an empty canvas, then turn it into their playground.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlaygroundPage,
});

type Mode = "loading" | "3d" | "2d" | "fallback";

function detectMode(): Mode {
  if (typeof window === "undefined") return "loading";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) return "fallback";
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const narrow = window.innerWidth < 768;
  let webgl = false;
  try {
    const canvas = document.createElement("canvas");
    webgl = Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    webgl = false;
  }
  if (!webgl) return "2d";
  return coarse || narrow ? "2d" : "3d";
}

function PlaygroundPage() {
  const [mode, setMode] = useState<Mode>("loading");
  const simRef = useRef<Sim | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [portfolio, setPortfolio] = useState(false);
  const [palette, setPalette] = useState<PlaygroundPalette | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = wrapRef.current;
    if (!element) return;
    const colors = resolvePlaygroundPalette(element);
    setPalette(colors);
    const m = detectMode();
    setMode(m);
    if (m !== "fallback" && !simRef.current) {
      simRef.current = createSim(6);
      simRef.current.crawlers.forEach((c) => { c.color = colors[c.id === "typo" ? "typography" : c.id as "layout" | "spacing" | "component" | "inspector" | "explorer"]; });
    }
  }, []);

  const onReady = useCallback(() => {
    wrapRef.current?.setAttribute("data-scene-ready", "1");
  }, []);

  // dev-only debug hooks
  useEffect(() => {
    if (!import.meta.env.DEV || !simRef.current) return;
    const sim = simRef.current;
    (window as unknown as { __game?: unknown }).__game = {
      get state() {
        return { pointer: sim.pointer, pointerActive: sim.pointerActive, phase: sim.phase, phaseTime: sim.phaseTime, time: sim.time, running: sim.running, pieces: sim.pieces.map((p) => ({ id: p.id, placed: p.placed, pos: p.pos, diagnostic: p.diagnostic })), crawlers: sim.crawlers.map((c) => ({ id: c.id, mode: c.mode, pos: c.pos })), pointerIdle: sim.pointerIdle };
      },
      sim: (seconds: number) => {
        const steps = Math.ceil(seconds * 60);
        for (let i = 0; i < steps; i++) {
          step(sim, 1 / 60);
        }
      },
    };
    return () => { delete (window as unknown as { __game?: unknown }).__game; };
  }, [mode]);

  useEffect(() => {
    const sim = simRef.current;
    if (!sim || mode === "fallback") return;
    let manualUntil = 0;
    let lastSeek = 0;
    let raf = 0;
    const override = () => { manualUntil = performance.now() + 1500; };
    const onScroll = () => {
      const track = trackRef.current;
      if (!track || performance.now() > manualUntil || !sim.started || sim.phase === "loop" || sim.phase === "playground") return;
      const now = performance.now();
      if (now - lastSeek < 100) return;
      lastSeek = now;
      const range = track.offsetHeight - window.innerHeight;
      seekStory(sim, Math.max(0, Math.min(1, (window.scrollY - track.offsetTop) / range)));
    };
    const tick = () => {
      const track = trackRef.current;
      if (track && sim.started && sim.running && !portfolio && sim.phase !== "playground" && performance.now() > manualUntil) {
        const progress = sim.phase === "loop" ? 1 - Math.min(1, sim.phaseTime / 8) : sceneProgress(sim.phase, sim.phaseTime);
        window.scrollTo({ top: track.offsetTop + progress * (track.offsetHeight - window.innerHeight), behavior: "instant" });
      }
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("wheel", override, { passive: true });
    window.addEventListener("touchstart", override, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    const key = (e: KeyboardEvent) => { if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(e.key)) override(); };
    window.addEventListener("keydown", key);
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("wheel", override); window.removeEventListener("touchstart", override); window.removeEventListener("scroll", onScroll); window.removeEventListener("keydown", key); };
  }, [mode, portfolio]);

  return (
    <div ref={trackRef} className={mode === "fallback" ? "" : "pg-scroll-track"}><div ref={wrapRef} className="pg-root" data-render-mode={mode}>
      <div className="pg-wordmark"><span className="pg-status-dot" />THE QA PLAYGROUND</div>
      {simRef.current ? <div className="pg-cast">{simRef.current.crawlers.map((c) => <span key={c.id}><i className={`pg-cast-${c.id}`} />{c.name}</span>)}</div> : null}
      {mode === "fallback" ? (
        <div className="pg-fallback">
          <h1>THE QA PLAYGROUND</h1>
          <Button onClick={() => setPortfolio(true)}>View portfolio</Button>
          <ButtonLink to="/" variant="outline">Back to home</ButtonLink>
        </div>
      ) : simRef.current && palette ? (
        <>
          {mode === "3d" ? (
            <Suspense fallback={<div className="pg-grid-bg" />}><div className="pg-scene-frame"><PlaygroundScene sim={simRef.current} onReady={onReady} palette={palette} /></div></Suspense>
          ) : (
            <Playground2D sim={simRef.current} onReady={onReady} palette={palette} />
          )}
          <Hud sim={simRef.current} onPortfolio={() => { if (simRef.current) simRef.current.running = false; setPortfolio(true); }} />
        </>
      ) : null}
      {portfolio ? <><PortfolioView /><Button className="pg-close-portfolio" variant="outline" onClick={() => { setPortfolio(false); if (simRef.current) simRef.current.running = true; }}>Return to playground</Button></> : null}
    </div></div>
  );
}
