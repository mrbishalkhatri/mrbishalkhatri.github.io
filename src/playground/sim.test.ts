import { describe, expect, it } from "vitest";
import { createSim, replay, restart, seekStory, setPaused, skipToPlayground, startBuild, step } from "./sim";

function advance(sim: ReturnType<typeof createSim>, seconds: number) {
  for (let i = 0; i < seconds * 60; i++) step(sim, 1 / 60);
}

describe("QA Playground storyboard", () => {
  it("runs blueprint, build, details, bugs, teamwork then complete", () => {
    const sim = createSim();
    startBuild(sim);
    expect(sim.phase).toBe("blueprint");
    advance(sim, 8.2);
    expect(sim.phase).toBe("build");
    advance(sim, 25);
    expect(sim.phase).toBe("details");
    advance(sim, 10);
    expect(sim.phase).toBe("bugs");
    advance(sim, 9);
    expect(sim.phase).toBe("teamwork");
    const card = sim.pieces.find((p) => p.id === "card3");
    if (!card) throw new Error("Missing portfolio card");
    expect(Math.abs(card.pos.x - card.home.x)).toBeLessThan(0.05);
    advance(sim, 8);
    expect(sim.phase).toBe("complete");
    expect(sim.pieces.filter((p) => p.id !== "reset").every((p) => p.placed)).toBe(true);
  });
  it("pause prevents all simulation progress", () => {
    const sim = createSim();
    startBuild(sim);
    setPaused(sim, true);
    advance(sim, 10);
    expect(sim.time).toBe(0);
  });
  it("autonomous play never ends on its own", () => {
    const sim = createSim();
    startBuild(sim);
    advance(sim, 200);
    expect(sim.phase).toBe("playground");
  });
  it("every crawler follows the pointer, at different distances", () => {
    const sim = createSim();
    skipToPlayground(sim);
    advance(sim, 9);
    sim.pointer = { x: 2, y: 1, z: 1.6 };
    sim.pointerActive = true;
    sim.pointerIdle = 0;
    advance(sim, 4);
    expect(sim.crawlers.every((c) => c.mode === "follow")).toBe(true);
    const d = sim.crawlers.map((c) => Math.hypot(c.pos.x - 2, c.pos.y - 1));
    expect(Math.max(...d)).toBeLessThan(3);
    expect(new Set(d.map((x) => x.toFixed(2))).size).toBeGreaterThan(1);
  });
  it("replay reverses back to an empty canvas, keeping renderer objects", () => {
    const sim = createSim();
    const first = sim.crawlers[0];
    skipToPlayground(sim);
    advance(sim, 6);
    replay(sim);
    expect(sim.phase).toBe("loop");
    advance(sim, 8.5);
    expect(sim.phase).toBe("intro");
    expect(sim.crawlers[0]).toBe(first);
    expect(sim.pieces.every((p) => !p.placed)).toBe(true);
  });
  it("scroll seeking lands in the matching scene", () => {
    const sim = createSim();
    seekStory(sim, 0.5);
    expect(sim.phase).toBe("build");
    restart(sim);
    expect(sim.phase).toBe("intro");
  });
});
