import type { Transition } from "../domain/dynamics";

export function TransitionControl({
  mode,
  onChange,
  label,
}: {
  mode: Transition;
  onChange: (mode: Transition) => void;
  label: string;
}) {
  return (
    <div className="chart-switch" role="group" aria-label={label}>
      <button
        type="button"
        aria-pressed={mode === "smooth"}
        onClick={() => onChange("smooth")}
      >
        Плавно
      </button>
      <button
        type="button"
        aria-pressed={mode === "step"}
        onClick={() => onChange("step")}
      >
        Ступенями
      </button>
    </div>
  );
}
