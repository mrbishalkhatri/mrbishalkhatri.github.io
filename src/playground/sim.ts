import { SCENES, STORY_DURATION } from "./storyboard";

/**
 * THE QA PLAYGROUND — pure simulation.
 * No React, no three.js: the scene only draws this state.
 *
 * Phases: intro → build → details → complete → playground → loop → (intro)
 * One stepper advances everything; the HUD subscribes to events.
 */

export type Phase = typeof SCENES[number]["phase"];

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type CrawlerMode =
  | "idle"
  | "wander"
  | "seek"
  | "carry"
  | "inspect"
  | "celebrate"
  | "chase"
  | "follow"
  | "press";

export interface CrawlerState {
  id: string;
  name: string;
  role: string;
  color: string;
  pos: Vec3;
  vel: Vec3;
  heading: number;
  mode: CrawlerMode;
  target: Vec3;
  speed: number;
  jitter: number;
  bob: number;
  carryOffset: Vec3;
  /** Signature tool held in the right gripper. */
  tool: CrawlerTool;
  personality: string;
  /** 0..1 tool-use / gesture intensity, eased by the sim. */
  action: number;
}

export type CrawlerTool = "blueprint" | "ruler" | "letters" | "grip" | "magnifier" | "headphones";

export interface PieceState {
  id: string;
  label: string;
  size: Vec3;
  home: Vec3;
  spawn: Vec3;
  pos: Vec3;
  rotY: number;
  placed: boolean;
  opacity: number;
  pulse: number;
  diagnostic: "none" | "warning" | "approved";
}

export interface SimEvent {
  type: "terminal" | "measure" | "phase" | "placed" | "banner";
  text: string;
}

interface BuildStep {
  piece: string;
  carriers: string[];
  measure: string;
  terminal: string;
  duration: number;
}

const V = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

export const CRAWLER_DEFS = [
  { id: "layout", name: "Layout", color: "--pg-layout", speed: 3.2, jitter: 0.25, tool: "blueprint", personality: "organized" },
  { id: "spacing", name: "Spacing", color: "--pg-spacing", speed: 2.8, jitter: 0.2, tool: "ruler", personality: "perfectionist" },
  { id: "typo", name: "Typography", color: "--pg-typography", speed: 3.1, jitter: 0.7, tool: "letters", personality: "artistic" },
  { id: "component", name: "Component", color: "--pg-component", speed: 4.2, jitter: 0.9, tool: "grip", personality: "clumsy" },
  { id: "inspector", name: "Inspector", color: "--pg-inspector", speed: 2.4, jitter: 0.25, tool: "magnifier", personality: "cautious" },
  { id: "explorer", name: "Explorer", color: "--pg-explorer", speed: 4.6, jitter: 1.1, tool: "headphones", personality: "mischievous" },
] as const;

/** Final layout of the "website" on the page plane (z = 0), world units. */
const PIECE_DEFS: Array<{ id: string; label: string; size: Vec3; home: Vec3 }> = [
  { id: "nav", label: "NAV", size: V(11, 0.7, 0.35), home: V(0, 3.4, 0) },
  { id: "hero", label: "H1", size: V(6.4, 1.1, 0.3), home: V(-1.4, 1.6, 0) },
  { id: "subtext", label: "P", size: V(4.6, 0.55, 0.25), home: V(-2.3, 0.6, 0) },
  { id: "buttons", label: "BTN", size: V(3.2, 0.6, 0.3), home: V(-2.6, -0.5, 0) },
  { id: "card1", label: "CARD", size: V(2.4, 1.9, 0.3), home: V(-3.4, -2.4, 0) },
  { id: "card2", label: "CARD", size: V(2.4, 1.9, 0.3), home: V(0, -2.4, 0) },
  { id: "card3", label: "CARD", size: V(2.4, 1.9, 0.3), home: V(3.4, -2.4, 0) },
  { id: "footer", label: "FOOTER", size: V(11, 0.5, 0.3), home: V(0, -4.1, 0) },
  { id: "reset", label: "RESET", size: V(1.6, 0.6, 0.3), home: V(4.6, 3.4, 0) },
];

const BUILD_STEPS: BuildStep[] = [
  { piece: "nav", carriers: ["layout", "component"], measure: "GRID: 12 COLUMNS", terminal: "DEPLOYING NAVIGATION...", duration: 4 },
  { piece: "hero", carriers: ["typo", "component"], measure: "TYPE: 700 / 56px", terminal: "CARRYING HEADLINE...", duration: 4 },
  { piece: "subtext", carriers: ["typo"], measure: "LINE-HEIGHT: 1.6", terminal: "SETTING BODY COPY...", duration: 3.2 },
  { piece: "buttons", carriers: ["spacing", "component"], measure: "GAP: 24px", terminal: "ALIGNING BUTTONS...", duration: 3.4 },
  { piece: "card1", carriers: ["component", "explorer"], measure: "PADDING: 32px", terminal: "ASSEMBLING CARDS...", duration: 3.4 },
  { piece: "card2", carriers: ["component", "layout"], measure: "MARGIN: 48px", terminal: "SNAPPING TO GRID...", duration: 3.2 },
  { piece: "card3", carriers: ["spacing", "inspector"], measure: "ALIGNMENT: CORRECTED", terminal: "ALIGNMENT: CORRECTED", duration: 3.2 },
];

const PHASE_DURATIONS = Object.fromEntries(SCENES.map((s) => [s.phase, s.duration || Infinity])) as Record<Phase, number>;

export interface Sim {
  phase: Phase;
  phaseTime: number;
  time: number;
  running: boolean;
  started: boolean;
  crawlers: CrawlerState[];
  pieces: PieceState[];
  stepIndex: number;
  stepTime: number;
  pointer: Vec3;
  pointerActive: boolean;
  pointerIdle: number;
  camera: { pos: Vec3; look: Vec3 };
  events: SimEvent[];
  listeners: Array<(e: SimEvent) => void>;
  fade: number; // 1 = visible, 0 = black (loop transition)
}

function makeCrawlers(count: number): CrawlerState[] {
  return CRAWLER_DEFS.slice(0, count).map((d, i) => ({
    id: d.id,
    name: d.name,
    role: d.name,
    color: d.color,
    pos: V(-6.5 - i * 0.3, -3.5 + (i % 3) * 2.2, 1.5),
    vel: V(0, 0, 0),
    heading: 0,
    mode: "idle" as CrawlerMode,
    target: V(-4 + i * 1.6, -1 + ((i * 2) % 3), 1.5),
    speed: d.speed,
    jitter: d.jitter,
    bob: i * 1.7,
    carryOffset: V(0, 0, 0),
    tool: d.tool as CrawlerTool,
    personality: d.personality,
    action: 0,
  }));
}

function makePieces(): PieceState[] {
  return PIECE_DEFS.map((p, i) => ({
    id: p.id,
    label: p.label,
    size: p.size,
    home: p.home,
    spawn: V(5.8 - (i % 3) * 4.8, 2.8 - (i % 4) * 1.7, 1),
    pos: V(5.8 - (i % 3) * 4.8, 2.8 - (i % 4) * 1.7, 1),
    rotY: 0.6,
    placed: false,
    opacity: 0,
    pulse: 0,
    diagnostic: "none",
  }));
}

export function createSim(crawlerCount = 6): Sim {
  return {
    phase: "intro",
    phaseTime: 0,
    time: 0,
    running: true,
    started: false,
    crawlers: makeCrawlers(crawlerCount),
    pieces: makePieces(),
    stepIndex: -1,
    stepTime: 0,
    pointer: V(0, 0, 2),
    pointerActive: false,
    pointerIdle: 99,
    camera: { pos: V(0, 0.5, 13), look: V(0, 0, 0) },
    events: [],
    listeners: [],
    fade: 1,
  };
}

function emit(sim: Sim, e: SimEvent) {
  sim.events.push(e);
  for (const l of sim.listeners) l(e);
}

export function onEvent(sim: Sim, l: (e: SimEvent) => void) {
  sim.listeners.push(l);
  return () => {
    sim.listeners = sim.listeners.filter((x) => x !== l);
  };
}

export function startBuild(sim: Sim) {
  if (sim.started) return;
  sim.started = true;
  sim.phase = "blueprint";
  sim.phaseTime = 0;
  sim.stepIndex = -1;
  sim.stepTime = 0;
  emit(sim, { type: "phase", text: "blueprint" });
  emit(sim, { type: "terminal", text: "INITIALIZING LAYOUT..." });
  emit(sim, { type: "terminal", text: "CALCULATING GRID..." });
  emit(sim, { type: "terminal", text: "ASSIGNING CRAWLERS..." });
}

export function setPaused(sim: Sim, paused: boolean) {
  sim.running = !paused;
}

export function skipToPlayground(sim: Sim) {
  for (const p of sim.pieces) {
    if (p.id === "reset") continue;
    p.placed = true;
    p.opacity = 1;
    p.pos = { ...p.home };
    p.diagnostic = "none";
    p.rotY = 0;
  }
  sim.started = true;
  sim.phase = "complete";
  sim.phaseTime = 0;
  emit(sim, { type: "phase", text: "complete" });
}

/** Replay is an explicit visitor action, never a timeout. */
export function replay(sim: Sim) {
  if (sim.phase === "intro" || sim.phase === "loop") return;
  sim.running = true;
  sim.phase = "loop";
  sim.phaseTime = 0;
  emit(sim, { type: "phase", text: "loop" });
}

/** Scroll override deterministically reconstructs the same renderer objects. */
export function seekStory(sim: Sim, progress: number) {
  const target = Math.max(0, Math.min(1, progress)) * STORY_DURATION;
  const fresh = createSim(sim.crawlers.length);
  fresh.crawlers.forEach((c, i) => { c.color = sim.crawlers[i]?.color ?? c.color; });
  startBuild(fresh);
  for (let elapsed = 0; elapsed < target; elapsed += 1 / 60) step(fresh, Math.min(1 / 60, target - elapsed));
  const paused = !sim.running;
  restore(sim, fresh);
  sim.running = !paused;
  emit(sim, { type: "phase", text: sim.phase });
}

export function restart(sim: Sim) {
  const fresh = createSim(sim.crawlers.length);
  fresh.crawlers.forEach((c, i) => { c.color = sim.crawlers[i]?.color ?? c.color; });
  restore(sim, fresh);
  emit(sim, { type: "phase", text: "intro" });
}

function restore(sim: Sim, fresh: Sim) {
  const listeners = sim.listeners;
  const crawlers = sim.crawlers;
  const pieces = sim.pieces;
  crawlers.forEach((c, i) => { const next = fresh.crawlers[i]; if (next) Object.assign(c, next); });
  pieces.forEach((p, i) => { const next = fresh.pieces[i]; if (next) Object.assign(p, next); });
  Object.assign(sim, fresh, { listeners, crawlers, pieces });
}

// --- movement helpers -------------------------------------------------------

function arrive(c: CrawlerState, target: Vec3, dt: number, speedMul = 1) {
  const dx = target.x - c.pos.x;
  const dy = target.y - c.pos.y;
  const dz = target.z - c.pos.z;
  const dist = Math.hypot(dx, dy, dz);
  const max = c.speed * speedMul;
  const speed = Math.min(max, dist * 3);
  const blend = 1 - Math.exp(-7 * dt);
  const inverse = dist > 0.01 ? speed / dist : 0;
  c.vel.x += (dx * inverse - c.vel.x) * blend;
  c.vel.y += (dy * inverse - c.vel.y) * blend;
  c.vel.z += (dz * inverse - c.vel.z) * blend;
  c.pos.x += c.vel.x * dt;
  c.pos.y += c.vel.y * dt;
  c.pos.z += c.vel.z * dt;
  if (Math.hypot(c.vel.x, c.vel.y) > 0.05) {
    c.heading = Math.atan2(c.vel.x, c.vel.y);
  }
  return dist;
}

function wander(c: CrawlerState, sim: Sim, dt: number, bounds = 5) {
  c.mode = "wander";
  c.bob += dt * (0.7 + c.jitter * 0.4);
  if (Math.sin(c.bob * 0.9) > 0.985 || distTo(c.pos, c.target) < 0.5) {
    c.target = V(
      (pseudoRand(c.bob + c.pos.x) - 0.5) * bounds * 2,
      (pseudoRand(c.bob * 1.3 + c.pos.y) - 0.5) * bounds * 1.2,
      1.2 + pseudoRand(c.bob * 0.7) * 1.5,
    );
  }
  arrive(c, c.target, dt, 0.55);
}

function distTo(a: Vec3, b: Vec3) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/** Deterministic pseudo-random from a seed number. */
function pseudoRand(seed: number) {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function pieceById(sim: Sim, id: string) {
  const piece = sim.pieces.find((p) => p.id === id);
  if (!piece) throw new Error(`Unknown construction piece: ${id}`);
  return piece;
}

function crawlerById(sim: Sim, id: string) {
  return sim.crawlers.find((c) => c.id === id);
}

// --- phase steppers ---------------------------------------------------------

function stepIntro(sim: Sim, dt: number) {
  sim.fade = Math.min(1, sim.fade + dt * 0.8);
  // Crawlers enter one by one, look around, scan the canvas.
  sim.crawlers.forEach((c, i) => {
    const entered = sim.phaseTime > i * 0.9;
    if (!entered) return;
    if (c.mode === "idle") c.mode = "wander";
    c.mode = c.id === "explorer" ? "wander" : "seek";
    arrive(c, V(-4 + i * 1.6, -1.7, 1.4), dt, 0.8);
    c.action = c.id === "layout" || c.id === "spacing" ? 0.7 : 0;
    if (c.id === "typo") c.pos.y += Math.max(0, Math.sin(c.bob * 5)) * dt * 0.4;
  });
  sim.camera.pos = lerpVec(sim.camera.pos, V(0, 0.5, 13), dt * 1.5);
  sim.camera.look = lerpVec(sim.camera.look, V(0, 0, 0), dt * 1.5);
}

function stepBuild(sim: Sim, dt: number) {
  // Advance steps
  const current = sim.stepIndex >= 0 ? BUILD_STEPS[sim.stepIndex] : undefined;
  if (sim.stepIndex === -1 || (current && sim.stepTime >= current.duration)) {
    sim.stepIndex += 1;
    sim.stepTime = 0;
    if (sim.stepIndex >= BUILD_STEPS.length) {
      sim.phase = "details";
      sim.phaseTime = 0;
      emit(sim, { type: "phase", text: "details" });
      emit(sim, { type: "terminal", text: "MAIN STRUCTURE COMPLETE." });
      return;
    }
    const step = BUILD_STEPS[sim.stepIndex];
    if (!step) return;
    emit(sim, { type: "terminal", text: step.terminal });
    const piece = pieceById(sim, step.piece);
    piece.opacity = 1;
    // assign carriers
    step.carriers.forEach((cid, i) => {
      const c = crawlerById(sim, cid);
      if (!c) return;
      c.mode = "carry";
      c.carryOffset = V((i - (step.carriers.length - 1) / 2) * (piece.size.x * 0.4 + 0.6), -piece.size.y * 0.5 - 0.5, 0.9);
    });
  }

  const step = BUILD_STEPS[sim.stepIndex];
  if (!step) return;
  const piece = pieceById(sim, step.piece);
  const carriers = step.carriers
    .map((cid) => crawlerById(sim, cid))
    .filter((c): c is CrawlerState => Boolean(c));

  if (!piece.placed) {
    const progress = Math.min(1, sim.stepTime / step.duration);
    const travel = Math.max(0, Math.min(1, (progress - 0.2) / 0.7));
    const eased = travel * travel * (3 - 2 * travel);
    piece.pos = lerpVec(piece.spawn, piece.home, eased);
    piece.rotY = 0.6 * (1 - eased);
    for (const c of carriers) {
      const target = V(piece.pos.x + c.carryOffset.x, piece.pos.y + c.carryOffset.y, piece.pos.z + c.carryOffset.z);
      arrive(c, target, dt, progress < 0.2 ? 2 : 2.8);
      c.action = lerp(c.action, 1, dt * 4);
    }
    if (travel >= 1) {
      piece.pos = { ...piece.home };
      piece.placed = true;
      piece.pulse = 1;
      emit(sim, { type: "measure", text: step.measure });
      emit(sim, { type: "placed", text: piece.id });
      for (const c of carriers) c.mode = "wander";
    }
  }

  // Non-carriers wander / inspect
  for (const c of sim.crawlers) {
    if (c.mode === "wander" || c.mode === "idle") {
      c.mode = "wander";
      wander(c, sim, dt, 5);
    }
  }

  sim.camera.pos = lerpVec(sim.camera.pos, V(0, 0.3, 12), dt * 1.2);
  sim.camera.look = lerpVec(sim.camera.look, V(0, -0.3, 0), dt * 1.2);
}

function transition(sim: Sim, phase: Phase) {
  sim.phase = phase;
  sim.phaseTime = 0;
  emit(sim, { type: "phase", text: phase });
}

function cue(sim: Sim, at: number, text: string, measure?: string) {
  if (sim.phaseTime < at || sim.events.some((e) => e.text === text)) return;
  emit(sim, { type: "terminal", text });
  if (measure) emit(sim, { type: "measure", text: measure });
}

function work(sim: Sim, id: string, target: Vec3, mode: CrawlerMode, dt: number, face?: Vec3) {
  const c = crawlerById(sim, id);
  if (!c) return;
  c.mode = mode;
  const distance = arrive(c, target, dt, 1.5);
  c.action = lerp(c.action, distance < 0.8 ? 1 : 0.3, dt * 4);
  if (face && distance < 0.8) c.heading = Math.atan2(face.x - c.pos.x, face.y - c.pos.y);
}

function shot(sim: Sim, pos: Vec3, look: Vec3, dt: number) {
  sim.camera.pos = lerpVec(sim.camera.pos, pos, dt * 1.5);
  sim.camera.look = lerpVec(sim.camera.look, look, dt * 1.5);
}

function stepBlueprint(sim: Sim, dt: number) {
  cue(sim, 0, "LAYOUT: projecting portfolio blueprint.", "GRID DETECTED");
  cue(sim, 3, "SPACING: container off-centre. Recalculating.", "ALIGNMENT: +8px");
  cue(sim, 6, "Blueprint corrected. Structure approved.", "LAYOUT READY");
  for (const p of sim.pieces) {
    if (p.id === "reset") continue;
    p.pos = { ...p.home };
    p.rotY = 0;
    p.opacity = 0.18;
  }
  sim.crawlers.forEach((c, i) => work(sim, c.id, V(-4 + i * 1.6, -0.7 + (i % 2) * 1.5, 1.4), i === 0 ? "press" : "inspect", dt, V(0, 0, 0)));
  shot(sim, V(0, 0.3, 12), V(0, 0, 0), dt);
  if (sim.phaseTime >= 8) {
    for (const p of sim.pieces) { p.pos = { ...p.spawn }; p.opacity = 0; }
    transition(sim, "build");
  }
}

function stepDetails(sim: Sim, dt: number) {
  const t = sim.phaseTime;
  const card = pieceById(sim, "card1");
  const hero = pieceById(sim, "hero");
  cue(sim, 0, "SPACING: measuring card gap.", "CURRENT GAP: 24px");
  cue(sim, 3, "LAYOUT + SPACING: agreeing on the grid.", "TARGET GAP: 32px");
  cue(sim, 6, "EXPLORER: heading moved. Nobody saw that...", "HEADING: +8px");
  cue(sim, 8, "TYPOGRAPHY: restoring heading alignment.", "HEADING ALIGNED");
  work(sim, "spacing", V(-1.7, -3.7, 1.2), "inspect", dt, card.pos);
  work(sim, "layout", V(-0.8, -3.7, 1.2), "press", dt, card.pos);
  work(sim, "typo", V(hero.pos.x - 1.4, hero.pos.y - 0.9, 1.2), "press", dt, hero.pos);
  work(sim, "explorer", V(hero.pos.x + 2, hero.pos.y + 0.9, 1.2), t > 6 && t < 8 ? "press" : "wander", dt, hero.pos);
  work(sim, "component", V(-3, -1.3, 1.2), "press", dt, pieceById(sim, "buttons").pos);
  work(sim, "inspector", V(3.7, -1.2, 1.2), "inspect", dt, card.pos);
  hero.pos.x = lerp(hero.pos.x, hero.home.x + (t > 6 && t < 8 ? 0.4 : 0), dt * 4);
  shot(sim, t < 6 ? V(-1.6, -2.2, 7) : V(-1.4, 1.1, 7), t < 6 ? V(-1.7, -2.8, 0) : V(-1.4, 1, 0), dt);
  if (t >= 10) { hero.pos = { ...hero.home }; transition(sim, "bugs"); }
}

function stepBugs(sim: Sim, dt: number) {
  const t = sim.phaseTime;
  const card = pieceById(sim, "card3");
  cue(sim, 0, "INSPECTOR: a card is outside its container.", "MISALIGNED COMPONENT");
  cue(sim, 3, "SPACING: correction calculated. COMPONENT: pulling.", "CORRECTING MARGIN");
  cue(sim, 6, "INSPECTOR: edges aligned. Correction confirmed.", "ALIGNMENT APPROVED");
  cue(sim, 7, "COMPONENT: celebration... another bump!", "RECHECKING BUTTONS");
  card.diagnostic = t < 6 ? "warning" : "approved";
  card.pos.x = lerp(card.pos.x, card.home.x + (t < 3 ? 0.85 : 0), dt * 3);
  work(sim, "inspector", V(card.pos.x + 1.5, card.pos.y, 1.4), "inspect", dt, card.pos);
  work(sim, "component", V(card.pos.x - 1.5, card.pos.y, 1.3), t > 6 ? "celebrate" : "carry", dt, card.pos);
  work(sim, "layout", V(1, -0.7, 1.3), "press", dt, card.pos);
  work(sim, "spacing", V(2.4, -3.7, 1.3), "inspect", dt, card.pos);
  work(sim, "typo", V(3, -0.9, 1.3), "inspect", dt, card.pos);
  work(sim, "explorer", V(4.8, -3.5, 1.3), "idle", dt, card.pos);
  const buttons = pieceById(sim, "buttons");
  buttons.pos.x = lerp(buttons.pos.x, buttons.home.x + (t > 7 && t < 8 ? 0.3 : 0), dt * 5);
  shot(sim, V(3.3, -1.8, 7.5), V(3.4, -2.4, 0), dt);
  if (t >= 9) { card.pos = { ...card.home }; buttons.pos = { ...buttons.home }; transition(sim, "teamwork"); }
}

function stepTeamwork(sim: Sim, dt: number) {
  const t = sim.phaseTime;
  const panel = pieceById(sim, "footer");
  const travel = Math.max(0, Math.min(1, (t - 1) / 4));
  panel.opacity = 1;
  panel.pos = lerpVec(V(0, -1.7, 1.2), panel.home, travel * travel * (3 - 2 * travel));
  panel.rotY = 0.15 * (1 - travel);
  cue(sim, 0, "The contact panel needs the whole team.", "TEAM LIFT");
  cue(sim, 5, "Contact panel installed. Take a look.", "SECTION ASSEMBLED");
  sim.crawlers.forEach((c, i) => {
    const x = -4.2 + i * 1.65;
    work(sim, c.id, V(x, panel.pos.y - 0.7, 1.4), t < 5 ? "carry" : "celebrate", dt, panel.pos);
  });
  if (travel >= 1 && !panel.placed) { panel.placed = true; panel.pulse = 1; }
  shot(sim, V(0, -0.5, 14), V(0, -1, 0), dt);
  if (t >= 8) transition(sim, "complete");
}

function stepComplete(sim: Sim, dt: number) {
  if (sim.phaseTime < 0.1 && !sim.events.some((e) => e.text === "BUILD COMPLETE")) {
    emit(sim, { type: "banner", text: "BUILD COMPLETE" });
    emit(sim, { type: "terminal", text: "ALL COMPONENTS ASSEMBLED" });
    emit(sim, { type: "terminal", text: "FINAL INSPECTION COMPLETE" });
  }
  // Everyone stops and looks at their work.
  for (const c of sim.crawlers) {
    c.mode = "idle";
    c.vel.x *= Math.exp(-4 * dt);
    c.vel.y *= Math.exp(-4 * dt);
    c.heading = lerp(c.heading, 0, dt * 2); // face the page
  }
  sim.camera.pos = lerpVec(sim.camera.pos, V(0, 0.4, 14), dt);
  sim.camera.look = lerpVec(sim.camera.look, V(0, -0.2, 0), dt);
}

function stepPlayground(sim: Sim, dt: number) {
  if (sim.phaseTime < 0.1 && !sim.events.some((e) => e.text === "FREE WILL ENGAGED")) {
    emit(sim, { type: "terminal", text: "FREE WILL ENGAGED" });
  }
  sim.crawlers.forEach((c, i) => {
    const joined = sim.phaseTime > (c.id === "explorer" ? 0 : 1 + i * 0.55);
    if (sim.pointerActive && joined) {
      c.mode = "follow";
      const angle = c.id === "spacing" ? sim.time * 0.65 : i * Math.PI / 3;
      const radius = c.id === "explorer" ? 0.55 : c.id === "inspector" ? 1.8 : c.id === "spacing" ? 1.35 : 1.05;
      let x = sim.pointer.x + Math.cos(angle) * radius;
      let y = sim.pointer.y + Math.sin(angle) * radius * 0.65;
      if (c.id === "typo") y += Math.max(0, Math.sin(c.bob * 5)) * 0.35;
      if (c.id === "layout") { x = sim.pointer.x - 1.2; y = sim.pointer.y - 0.8; }
      if (c.id === "component") x += Math.sin(sim.time * 2) * 0.25;
      for (const other of sim.crawlers) {
        if (other === c) continue;
        const dx = c.pos.x - other.pos.x;
        const dy = c.pos.y - other.pos.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 0.01 && distance < 0.75) { x += dx / distance * 0.45; y += dy / distance * 0.45; }
      }
      arrive(c, V(x, y, 1.6), dt, c.id === "component" ? 1.25 : 1);
      if (sim.pointerIdle > 0.5) c.heading = Math.atan2(sim.pointer.x - c.pos.x, sim.pointer.y - c.pos.y);
      c.action = c.id === "inspector" || c.id === "spacing" ? 1 : 0.4;
    } else {
      wander(c, sim, dt, 5);
    }
  });

  sim.camera.pos = lerpVec(sim.camera.pos, V(0, 0.6, 11.5), dt);
  sim.camera.look = lerpVec(sim.camera.look, V(0, -0.2, 0), dt);
}

function stepLoop(sim: Sim, dt: number) {
  const t = sim.phaseTime;
  const reset = pieceById(sim, "reset");
  reset.opacity = Math.min(1, reset.opacity + dt * 2);
  reset.pos = { ...reset.home };
  reset.rotY = 0;
  sim.crawlers.forEach((c, i) => work(sim, c.id, V(reset.home.x - 2.5 + i * 0.65, reset.home.y - 1, 1.4), c.id === "component" && t > 1.5 ? "press" : "seek", dt, reset.pos));
  cue(sim, 2, "EXPLORER found the reset station. COMPONENT: replay!", "DISASSEMBLING");
  if (t > 2.5) {
    const reverse = sim.pieces.filter((p) => p.id !== "reset").slice().reverse();
    reverse.forEach((p, i) => {
      const progress = Math.max(0, Math.min(1, (t - 2.5 - i * 0.32) / 2));
      p.pos = lerpVec(p.home, p.spawn, progress * progress * (3 - 2 * progress));
      p.rotY = progress * 0.6;
      p.opacity = 1 - progress;
      p.placed = progress === 0;
      p.diagnostic = "none";
    });
    shot(sim, V(0, 0.5, 16), V(0, 0, 0), dt);
  }
  if (t >= 8) restart(sim);
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * Math.min(1, t);
}

function lerpVec(a: Vec3, b: Vec3, t: number): Vec3 {
  const k = Math.min(1, t);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
}

export function step(sim: Sim, dt: number) {
  if (!sim.running) return;
  const clamped = Math.min(dt, 0.05);
  sim.time += clamped;
  sim.phaseTime += clamped;
  sim.pointerIdle += clamped;
  if (sim.phase === "build") sim.stepTime += clamped;

  switch (sim.phase) {
    case "intro":
      stepIntro(sim, clamped);
      break;
    case "blueprint":
      stepBlueprint(sim, clamped);
      break;
    case "build":
      stepBuild(sim, clamped);
      break;
    case "details":
      stepDetails(sim, clamped);
      break;
    case "bugs":
      stepBugs(sim, clamped);
      break;
    case "teamwork":
      stepTeamwork(sim, clamped);
      break;
    case "complete":
      stepComplete(sim, clamped);
      if (sim.phaseTime >= PHASE_DURATIONS.complete) {
        sim.phase = "playground";
        sim.phaseTime = 0;
        emit(sim, { type: "phase", text: "playground" });
      }
      break;
    case "playground":
      stepPlayground(sim, clamped);
      break;
    case "loop":
      stepLoop(sim, clamped);
      break;
  }

  // piece pulse decay + idle bob for crawlers
  for (const p of sim.pieces) p.pulse = Math.max(0, p.pulse - clamped * 2);
  for (const c of sim.crawlers) {
    c.bob += clamped * 2;
    if (sim.phase !== "details") c.action = lerp(c.action, c.mode === "carry" || c.mode === "press" || c.mode === "follow" ? 1 : 0, clamped * 3);
  }
}
