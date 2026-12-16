import { useRef, useState, type SVGProps } from "react";

const initial = { azimuth: 0, elevation: 21 };
const wrap = (angle: number) => ((Math.round(angle) % 360) + 360) % 360;
const clamp = (angle: number) => Math.min(65, Math.max(18, Math.round(angle)));

export function useRadarCamera() {
  const [view, setView] = useState(initial);
  const drag = useRef<{
    pointer: number;
    x: number;
    y: number;
    origin: typeof initial;
    degreesPerPixel: number;
  } | null>(null);
  const moved = useRef(false);
  const reset = () => setView(initial);

  const handlers: SVGProps<SVGSVGElement> = {
    tabIndex: 0,
    onPointerDown(event) {
      if (!event.isPrimary || event.button !== 0) return;
      moved.current = false;
      drag.current = {
        pointer: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        origin: view,
        degreesPerPixel:
          240 / event.currentTarget.getBoundingClientRect().width,
      };
      // Capture on the hit element to preserve ordinary clicks on rays and planes.
      (event.target as Element).setPointerCapture(event.pointerId);
    },
    onPointerMove(event) {
      const start = drag.current;
      if (start?.pointer !== event.pointerId) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (!moved.current && Math.hypot(dx, dy) < 5) return;
      moved.current = true;
      setView({
        azimuth: wrap(start.origin.azimuth + dx * start.degreesPerPixel),
        elevation: clamp(
          start.origin.elevation - (dy * start.degreesPerPixel) / 2,
        ),
      });
    },
    onLostPointerCapture(event) {
      if (drag.current?.pointer === event.pointerId) drag.current = null;
    },
    onClickCapture(event) {
      if (moved.current) event.stopPropagation();
    },
    onKeyDown(event) {
      const { azimuth, elevation } = view;
      switch (event.key) {
        case "ArrowLeft":
          setView({ elevation, azimuth: wrap(azimuth - 5) });
          break;
        case "ArrowRight":
          setView({ elevation, azimuth: wrap(azimuth + 5) });
          break;
        case "ArrowUp":
          setView({ azimuth, elevation: clamp(elevation + 2) });
          break;
        case "ArrowDown":
          setView({ azimuth, elevation: clamp(elevation - 2) });
          break;
        case "Home":
          reset();
          break;
        default:
          return;
      }
      event.preventDefault();
    },
  };

  return {
    ...view,
    handlers,
    reset,
    setElevation: (elevation: number) =>
      setView({ ...view, elevation: clamp(elevation) }),
  };
}
