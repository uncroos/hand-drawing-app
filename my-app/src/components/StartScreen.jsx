import { useEffect, useRef } from "react";
import "./StartScreen.css";

export default function StartScreen({ onStart }) {
  const gridRef = useRef(null);

  // 배경 파티클 효과
  useEffect(() => {
    const canvas = gridRef.current;
    const ctx = canvas.getContext("2d");
    let raf;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const dots = Array.from({ length: 80 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      r: Math.random() * 1.5 + 0.5,
    }));

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // 연결선
      dots.forEach((a, i) => {
        dots.slice(i + 1).forEach((b) => {
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 120) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(0,255,136,${0.12 * (1 - d / 120)})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        });
        // 점
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0,255,136,0.35)";
        ctx.fill();

        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 0 || a.x > canvas.width) a.vx *= -1;
        if (a.y < 0 || a.y > canvas.height) a.vy *= -1;
      });

      raf = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div className="start-screen">
      <canvas ref={gridRef} className="bg-canvas" />

      <div className="start-content">
        <div className="logo-wrap">
          <span className="logo-icon">✦</span>
          <h1 className="logo-title">HAND<span>DRAW</span></h1>
        </div>

        <p className="subtitle">
          손가락으로 그리는 캔버스
        </p>

        <div className="guide-cards">
          <div className="guide-card">
            <span className="card-num">01</span>
            <p>카메라 앞에 손을 올려두세요</p>
          </div>
          <div className="guide-card">
            <span className="card-num">02</span>
            <p><kbd>Shift</kbd> + <kbd>Space</kbd> 로 드로잉 ON/OFF</p>
          </div>
          <div className="guide-card">
            <span className="card-num">03</span>
            <p>검지 끝으로 자유롭게 그리세요</p>
          </div>
        </div>

        <button className="start-btn" onClick={onStart}>
          <span>시작하기</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="5" y1="12" x2="19" y2="12"/>
            <polyline points="12 5 19 12 12 19"/>
          </svg>
        </button>
      </div>
    </div>
  );
}
