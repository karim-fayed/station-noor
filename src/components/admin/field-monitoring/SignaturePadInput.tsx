import React, { useRef, useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Eraser, PenTool } from "lucide-react";

interface SignaturePadInputProps {
  label: string;
  value?: string;
  onChange: (dataUrl: string) => void;
}

const SignaturePadInput: React.FC<SignaturePadInputProps> = ({ label, value, onChange }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasStrokes, setHasStrokes] = useState(Boolean(value));

  useEffect(() => {
    setHasStrokes(Boolean(value));
  }, [value]);

  const getCoords = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if ("touches" in e && e.touches.length > 0) {
      return {
        x: ((e.touches[0].clientX - rect.left) * canvas.width) / rect.width,
        y: ((e.touches[0].clientY - rect.top) * canvas.height) / rect.height,
      };
    }
    const me = e as React.MouseEvent;
    return {
      x: ((me.clientX - rect.left) * canvas.width) / rect.width,
      y: ((me.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    if ("touches" in e) {
      e.preventDefault();
    }
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#311b47";
    setIsDrawing(true);
    setHasStrokes(true);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    if ("touches" in e) {
      e.preventDefault();
    }
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      onChange(canvas.toDataURL("image/png"));
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasStrokes(false);
    onChange("");
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-1.5">
          <PenTool className="h-4 w-4 text-noor-purple" />
          {label}
        </span>
        {hasStrokes && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClear}
            className="h-7 px-2.5 text-xs text-rose-600 border-rose-200 hover:bg-rose-50 rounded-lg"
          >
            <Eraser className="h-3.5 w-3.5 ml-1" />
            مسح التوقيع
          </Button>
        )}
      </div>
      <div className="relative rounded-2xl border-2 border-dashed border-purple-300 bg-white overflow-hidden touch-none shadow-2xs">
        {!hasStrokes && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none text-slate-300 gap-1">
            <PenTool className="h-6 w-6 opacity-40" />
            <span className="text-xs font-semibold">وقّع هنا بإصبعك أو بالقلم</span>
          </div>
        )}
        {/* خط إرشادي خفيف للتوقيع */}
        <div className="absolute bottom-8 left-6 right-6 border-b border-slate-100 pointer-events-none" />
        <canvas
          ref={canvasRef}
          width={720}
          height={280}
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={endDraw}
          onMouseLeave={endDraw}
          onTouchStart={startDraw}
          onTouchMove={draw}
          onTouchEnd={endDraw}
          className="w-full h-48 sm:h-44 cursor-crosshair block"
        />
      </div>
    </div>
  );
};

export default SignaturePadInput;
