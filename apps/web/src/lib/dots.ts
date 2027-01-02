// A grid of dots on a canvas. Dots move away from the pointer, spring back, and ripple on click.
// It only draws while something is moving.

export interface Dot {
  x: number;
  y: number;
  /** Part of a shape, drawn bright. */
  lit?: boolean;
  /** Share of the field's dot radius. */
  size?: number;
}

interface Options {
  /** Home positions for the current size. Returns the dot radius too. */
  layout: (width: number, height: number) => { dots: Dot[]; radius: number };
  /** Reach of the pointer in pixels. */
  reach: number;
  /** How far a dot under the pointer is pushed. */
  push: number;
}

export function dotField(canvas: HTMLCanvasElement, { layout, reach, push }: Options) {
  const context = canvas.getContext("2d")!;
  const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const colors = { base: css("--dot"), lit: css("--foreground"), near: css("--chart-1") };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let dots: (Dot & { dx: number; dy: number; vx: number; vy: number })[] = [];
  let radius = 1;
  let pointer: { x: number; y: number } | null = null;
  let ripples: { x: number; y: number; start: number }[] = [];
  let frame = 0;

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const next = layout(width, height);
    radius = next.radius;
    dots = next.dots.map((d) => ({ ...d, dx: 0, dy: 0, vx: 0, vy: 0 }));
    wake();
  }

  function draw(now: number) {
    frame = 0;
    const { width, height } = canvas.getBoundingClientRect();
    context.clearRect(0, 0, width, height);
    ripples = ripples.filter((r) => now - r.start < 900);
    let moving = ripples.length > 0;

    for (const dot of dots) {
      let tx = 0;
      let ty = 0;
      let heat = 0;
      if (pointer) {
        const ox = dot.x - pointer.x;
        const oy = dot.y - pointer.y;
        const distance = Math.hypot(ox, oy);
        if (distance < reach) {
          heat = 1 - distance / reach;
          if (!still) {
            tx = (ox / (distance || 1)) * heat * heat * push;
            ty = (oy / (distance || 1)) * heat * heat * push;
          }
        }
      }
      for (const ripple of ripples) {
        const ox = dot.x - ripple.x;
        const oy = dot.y - ripple.y;
        const distance = Math.hypot(ox, oy);
        const age = (now - ripple.start) / 900;
        const wave = Math.max(0, 1 - Math.abs(distance - age * 420) / 40) * (1 - age);
        if (wave > 0) {
          heat = Math.max(heat, wave);
          tx += (ox / (distance || 1)) * wave * push;
          ty += (oy / (distance || 1)) * wave * push;
        }
      }

      dot.vx = (dot.vx + (tx - dot.dx) * 0.12) * 0.78;
      dot.vy = (dot.vy + (ty - dot.dy) * 0.12) * 0.78;
      dot.dx += dot.vx;
      dot.dy += dot.vy;
      if (Math.abs(dot.vx) + Math.abs(dot.vy) > 0.02) moving = true;

      const x = dot.x + dot.dx;
      const y = dot.y + dot.dy;
      context.beginPath();
      context.arc(x, y, radius * (dot.size ?? 1) * (1 + heat * 0.6), 0, Math.PI * 2);
      context.fillStyle = dot.lit ? colors.lit : colors.base;
      context.fill();
      if (heat > 0.05) {
        context.globalAlpha = Math.min(1, heat * 1.4);
        context.fillStyle = colors.near;
        context.fill();
        context.globalAlpha = 1;
      }
    }

    if (moving) wake();
  }

  function wake() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  const place = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const leave = () => {
    pointer = null;
    wake();
  };
  addEventListener("pointermove", (event) => {
    pointer = place(event);
    wake();
  }, { passive: true });
  addEventListener("pointerdown", (event) => {
    if (still) return;
    ripples.push({ ...place(event), start: performance.now() });
    wake();
  }, { passive: true });
  addEventListener("pointerup", (event) => {
    if (event.pointerType === "touch") leave();
  }, { passive: true });
  addEventListener("pointercancel", leave, { passive: true });
  document.documentElement.addEventListener("pointerleave", leave);
  addEventListener("scroll", wake, { passive: true });
  new ResizeObserver(resize).observe(canvas);
}

/** An even grid that fills the canvas. */
export function grid(spacing: number, radius: number) {
  return (width: number, height: number) => {
    const dots: Dot[] = [];
    for (let y = spacing / 2; y < height; y += spacing) {
      for (let x = (width % spacing) / 2; x < width; x += spacing) dots.push({ x, y });
    }
    return { dots, radius };
  };
}

const glyphs: Record<string, string[]> = {
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  N: ["10001", "10001", "11001", "10101", "10011", "10001", "10001"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
};

/** A word spelled in lit dots on a grid, with one spare column and row of unlit dots around it. */
export function word(text: string) {
  const rows = Array.from({ length: 7 }, (_, y) => [...text].map((letter) => glyphs[letter]![y]).join("00"));
  const columns = rows[0]!.length + 2;
  return (width: number, height: number) => {
    // Spare height, so dots pushed out of the word are not cut off.
    const cell = Math.min(width / columns, height / 13);
    const left = (width - cell * columns) / 2 + cell / 2;
    const top = (height - cell * 9) / 2 + cell / 2;
    const dots: Dot[] = [];
    for (let y = 0; y < 9; y++) {
      for (let x = 0; x < columns; x++) {
        const lit = rows[y - 1]?.[x - 1] === "1";
        dots.push({ x: left + x * cell, y: top + y * cell, lit, size: lit ? 1 : 0.45 });
      }
    }
    return { dots, radius: cell * 0.36 };
  };
}
