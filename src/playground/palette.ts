/** Canvas normalizes CSS theme colors for Three.js and SVG alike. Browser only. */
export function resolvePlaygroundPalette(element: HTMLElement) {
  const styles = getComputedStyle(element);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d");
  const read = (token: string) => {
    if (!ctx) return "currentColor";
    ctx.fillStyle = styles.getPropertyValue(token).trim();
    ctx.fillRect(0, 0, 1, 1);
    const data = ctx.getImageData(0, 0, 1, 1).data;
    return `rgb(${data[0]}, ${data[1]}, ${data[2]})`;
  };
  return {
    layout: read("--pg-layout"), spacing: read("--pg-spacing"), typography: read("--pg-typography"),
    component: read("--pg-component"), inspector: read("--pg-inspector"), explorer: read("--pg-explorer"),
    background: read("--pg-background"), surface: read("--pg-surface"), grid: read("--pg-grid"),
    primary: read("--pg-primary"), secondary: read("--pg-secondary"), accent: read("--pg-accent"),
    metal: read("--pg-metal"), chrome: read("--pg-chrome"), eye: read("--pg-eye"), pupil: read("--pg-pupil"),
    warning: read("--pg-warning"), lens: read("--pg-lens"), ruler: read("--pg-ruler"),
  };
}

export type PlaygroundPalette = ReturnType<typeof resolvePlaygroundPalette>;