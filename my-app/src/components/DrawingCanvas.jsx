import { useRef, useEffect, forwardRef, useImperativeHandle } from "react";
import "./DrawingCanvas.css";

const DrawingCanvas = forwardRef(function DrawingCanvas(
  { brushColor, brushSize },
  ref
) {
  const canvasRef = useRef(null);
  const lastPoint = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const resize = () => {
      // 현재 내용 보존
      const tmp = canvas.toDataURL();
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const img = new Image();
      img.onload = () => canvas.getContext("2d").drawImage(img, 0, 0);
      img.src = tmp;
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  // 부모에서 호출 가능한 메서드 노출
  useImperativeHandle(ref, () => ({
    drawPoint(nx, ny, isDrawing) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      // 정규화 좌표 → 실제 픽셀 (x 반전: 미러 모드)
      const x = nx * canvas.width;
      const y = ny * canvas.height;

      if (!isDrawing) {
        lastPoint.current = null;
        return;
      }

      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.strokeStyle = brushColor;
      ctx.lineWidth = brushSize;

      if (lastPoint.current) {
        ctx.beginPath();
        ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      lastPoint.current = { x, y };
    },

    clear() {
      const canvas = canvasRef.current;
      canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
      lastPoint.current = null;
    },

    save() {
      const canvas = canvasRef.current;
      const link = document.createElement("a");
      link.download = `handdraw_${Date.now()}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    },
  }));

  return (
    <canvas
      ref={canvasRef}
      className="drawing-canvas"
    />
  );
});

export default DrawingCanvas;
