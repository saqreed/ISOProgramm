export type Transition = "smooth" | "step";

// Normalized interval s = (t - t0) / (t1 - t0), 0 <= s <= 1.
export function progress(s: number, mode: Transition) {
  if (mode === "step") return s < 1 ? 0 : 1;
  return s * s * (3 - 2 * s);
}

type Point = { x: number; y: number };

export function seriesPath(points: (Point | undefined)[], mode: Transition) {
  return points
    .map((point, i) => {
      if (!point) return "";
      const { x, y } = point;
      const previous = points[i - 1];
      if (!previous) return `M${x},${y}`;
      if (mode === "step") return `H${x}V${y}`;
      // The Bézier x coordinate varies uniformly, y follows progress(s).
      const third = (x - previous.x) / 3;
      return `C${previous.x + third},${previous.y} ${x - third},${y} ${x},${y}`;
    })
    .join(" ");
}
