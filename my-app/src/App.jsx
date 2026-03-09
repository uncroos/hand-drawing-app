import { useState, useRef, useEffect } from "react";
import DrawingCanvas from "./components/DrawingCanvas";
import StartScreen from "./components/StartScreen";
import Toolbar from "./components/Toolbar";
import "./App.css";

export default function App() {
  const [phase, setPhase] = useState("start");
  const [isConnected, setIsConnected] = useState(false);
  const [drawingMode, setDrawingMode] = useState(false);
  const [brushColor, setBrushColor] = useState("#00ff88");
  const [brushSize, setBrushSize] = useState(3);
  const [showCamera, setShowCamera] = useState(true);
  const wsRef      = useRef(null);
  const canvasRef  = useRef(null);
  const retryTimer = useRef(null);
  const unmounted  = useRef(false);

  useEffect(() => {
    unmounted.current = false;
    if (phase !== "drawing") return;

    function connect() {
      if (unmounted.current) return;
      if (wsRef.current?.readyState === WebSocket.OPEN) return;

      const ws = new WebSocket("ws://localhost:8000/ws");
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmounted.current) { ws.close(); return; }
        setIsConnected(true);
      };

      ws.onmessage = (e) => {
        const data = JSON.parse(e.data);
        if (data.type === "mode")   setDrawingMode(data.drawing);
        if (data.type === "coords") canvasRef.current?.drawPoint(data.x, data.y, data.drawing);
      };

      ws.onclose = () => {
        setIsConnected(false);
        if (!unmounted.current) {
          retryTimer.current = setTimeout(connect, 3000);
        }
      };

      ws.onerror = () => ws.close();
    }

    connect();

    return () => {
      unmounted.current = true;
      clearTimeout(retryTimer.current);
      wsRef.current?.close();
    };
  }, [phase]);

  const handleSave  = () => canvasRef.current?.save();
  const handleClear = () => canvasRef.current?.clear();
  const handleReset = () => {
    unmounted.current = true;
    clearTimeout(retryTimer.current);
    wsRef.current?.close();
    handleClear();
    setPhase("start");
    setIsConnected(false);
  };

  if (phase === "start") {
    return <StartScreen onStart={() => setPhase("drawing")} />;
  }

  return (
    <div className="app-container">
      {showCamera && (
        <img
          src="http://localhost:8000/video"
          alt="camera"
          className="camera-bg"
        />
      )}
      <DrawingCanvas
        ref={canvasRef}
        brushColor={brushColor}
        brushSize={brushSize}
      />
      <Toolbar
        isConnected={isConnected}
        drawingMode={drawingMode}
        brushColor={brushColor}
        brushSize={brushSize}
        showCamera={showCamera}
        onColorChange={setBrushColor}
        onSizeChange={setBrushSize}
        onToggleCamera={() => setShowCamera((v) => !v)}
        onSave={handleSave}
        onClear={handleClear}
        onReset={handleReset}
      />
    </div>
  );
}
