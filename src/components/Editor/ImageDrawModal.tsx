import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Eraser, RotateCcw, Save, X } from 'lucide-react';

interface ImageDrawModalProps {
  open: boolean;
  imageUrl: string;
  fileName: string;
  onSave: (file: File) => void;
  onClose: () => void;
}

const PEN_COLORS = ['#e05d5d', '#1c1b19', '#ffffff', '#2563eb', '#16a34a'];

export function ImageDrawModal({
  open,
  imageUrl,
  fileName,
  onSave,
  onClose,
}: ImageDrawModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseImageRef = useRef<HTMLImageElement | null>(null);
  const strokesRef = useRef<ImageData[]>([]);
  const drawingRef = useRef(false);

  const [color, setColor] = useState(PEN_COLORS[0]);
  const [lineWidth, setLineWidth] = useState(4);

  const drawBaseImage = () => {
    const canvas = canvasRef.current;
    const img = baseImageRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      const img = new Image();
      img.onload = () => {
        baseImageRef.current = img;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const maxW = 960;
        const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        strokesRef.current = [];
        drawBaseImage();
      };
      img.src = imageUrl;
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, imageUrl]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
    const onClick = (e: MouseEvent) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) {
        dialog.close();
      }
    };
    dialog.addEventListener('click', onClick);
    return () => dialog.removeEventListener('click', onClick);
  }, []);

  const toCanvasCoords = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    strokesRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const { x, y } = toCanvasCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = toCanvasCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const handleUndoStroke = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const prev = strokesRef.current.pop();
    if (ctx && prev) ctx.putImageData(prev, 0, 0);
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const base = fileName.replace(/\.[^.]+$/, '') || 'annotated';
      onSave(new File([blob], `${base}.png`, { type: 'image/png' }));
      dialogRef.current?.close();
    }, 'image/png');
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="draw-modal-title"
      onClose={onClose}
      className="font-ui m-auto w-full max-w-3xl rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-[var(--text-primary)] shadow-xl"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="draw-modal-title" className="text-sm font-semibold">
          Draw on Image
        </h2>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            {PEN_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Color ${c}`}
                style={{ backgroundColor: c }}
                className={`h-5 w-5 rounded-full border ${
                  color === c ? 'ring-2 ring-[var(--text-primary)] ring-offset-1' : 'border-[var(--border-hairline)]'
                }`}
              />
            ))}
          </div>
          <input
            type="range"
            min={2}
            max={14}
            value={lineWidth}
            onChange={(e) => setLineWidth(Number(e.target.value))}
            aria-label="Brush size"
            className="w-16"
          />
          <button
            type="button"
            onClick={handleUndoStroke}
            title="Undo stroke"
            className="memoria-hover rounded border border-[var(--border-hairline)] p-1.5 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={drawBaseImage}
            title="Reset drawing"
            className="memoria-hover rounded border border-[var(--border-hairline)] p-1.5 text-xs"
          >
            <Eraser className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1 rounded bg-[var(--text-primary)] px-2.5 py-1 text-xs font-medium text-[var(--bg-surface)]"
          >
            <Save className="h-3.5 w-3.5" strokeWidth={1.5} />
            Save
          </button>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close draw editor"
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div className="flex max-h-[70dvh] items-center justify-center overflow-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="max-h-[65dvh] max-w-full cursor-crosshair touch-none rounded object-contain"
        />
      </div>
    </dialog>
  );
}
