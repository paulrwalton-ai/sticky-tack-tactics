import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Eraser, X } from "lucide-react";

interface Props {
  active: boolean;
  onClose: () => void;
  color?: string;
}

/**
 * Absolutely-positioned drawing canvas. Parent must be `relative`.
 * When `active` is true, canvas captures pointer events and lets the
 * user draw freehand strokes over whatever is below (e.g. the field).
 */
export function DrawOverlay({ active, onClose, color = "#facc15" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastRef = useRef<{ x: number; y: number } | null>(null);
  const [colorState, setColorState] = useState(color);

  // Resize canvas to its parent on mount / resize, preserving drawing.
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const resize = () => {
      const parent = cv.parentElement;
      if (!parent) return;
      const { width, height } = parent.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      // preserve existing image
      const prev = document.createElement("canvas");
      prev.width = cv.width;
      prev.height = cv.height;
      prev.getContext("2d")?.drawImage(cv, 0, 0);
      cv.width = Math.floor(width * dpr);
      cv.height = Math.floor(height * dpr);
      cv.style.width = `${width}px`;
      cv.style.height = `${height}px`;
      const ctx = cv.getContext("2d");
      if (ctx && prev.width && prev.height) {
        ctx.drawImage(prev, 0, 0, cv.width, cv.height);
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (cv.parentElement) ro.observe(cv.parentElement);
    return () => ro.disconnect();
  }, []);

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const cv = canvasRef.current!;
    const rect = cv.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    return { x: (e.clientX - rect.left) * dpr, y: (e.clientY - rect.top) * dpr };
  }

  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!active) return;
    e.preventDefault();
    (e.target as Element).setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastRef.current = pos(e);
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!active || !drawingRef.current) return;
    const cv = canvasRef.current!;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const p = pos(e);
    const last = lastRef.current ?? p;
    ctx.strokeStyle = colorState;
    ctx.lineWidth = 4 * (window.devicePixelRatio || 1);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    lastRef.current = p;
  }
  function up() {
    drawingRef.current = false;
    lastRef.current = null;
  }

  function clear() {
    const cv = canvasRef.current;
    const ctx = cv?.getContext("2d");
    if (cv && ctx) ctx.clearRect(0, 0, cv.width, cv.height);
  }

  const colors = ["#facc15", "#ef4444", "#3b82f6", "#ffffff"];

  return (
    <>
      <canvas
        ref={canvasRef}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        className="absolute inset-0 z-30"
        style={{
          pointerEvents: active ? "auto" : "none",
          touchAction: active ? "none" : "auto",
          cursor: active ? "crosshair" : "default",
        }}
      />
      {active && (
        <div className="absolute right-2 top-2 z-40 flex items-center gap-1 rounded-md bg-background/90 p-1 shadow">
          {colors.map((c) => (
            <button
              key={c}
              onClick={() => setColorState(c)}
              aria-label={`Color ${c}`}
              className={`h-6 w-6 rounded-full border-2 ${colorState === c ? "border-foreground" : "border-transparent"}`}
              style={{ background: c }}
            />
          ))}
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={clear} aria-label="Clear">
            <Eraser className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}
    </>
  );
}
