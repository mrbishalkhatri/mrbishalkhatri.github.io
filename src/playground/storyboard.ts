/** Shared scene direction; timing and identity do not depend on a renderer. */
export const SCENES = [
  { phase: "intro", title: "THE EMPTY CANVAS", duration: 0 },
  { phase: "blueprint", title: "PLANNING THE BLUEPRINT", duration: 8 },
  { phase: "build", title: "ASSEMBLING THE STRUCTURE", duration: 24.4 },
  { phase: "details", title: "PERFECTING THE DETAILS", duration: 10 },
  { phase: "bugs", title: "FINDING & FIXING BUGS", duration: 9 },
  { phase: "teamwork", title: "TEAMWORK IN ACTION", duration: 8 },
  { phase: "complete", title: "BUILD COMPLETE", duration: 5 },
  { phase: "playground", title: "THEY DISCOVER YOU", duration: 0 },
  { phase: "loop", title: "RESET & REPLAY", duration: 8 },
] as const;

export const STORY_DURATION = SCENES.slice(1, 7).reduce((sum, scene) => sum + scene.duration, 0);

export function sceneProgress(phase: string, time: number) {
  if (phase === "intro") return 0;
  if (phase === "playground" || phase === "loop") return 1;
  let elapsed = 0;
  for (const scene of SCENES.slice(1, 7)) {
    if (scene.phase === phase) return Math.min(1, (elapsed + time) / STORY_DURATION);
    elapsed += scene.duration;
  }
  return 0;
}