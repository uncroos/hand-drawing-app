import "./Toolbar.css";

const COLORS = [
  "#00ff88", "#ff3366", "#3399ff", "#ffcc00",
  "#ff6600", "#cc44ff", "#ffffff", "#00ccff",
];

export default function Toolbar({
  isConnected,
  drawingMode,
  brushColor,
  brushSize,
  showCamera,
  onColorChange,
  onSizeChange,
  onToggleCamera,
  onSave,
  onClear,
  onReset,
}) {
  return (
    <div className="toolbar">
      {/* 상태 표시 */}
      <div className="tb-section status-section">
        <div className={`conn-dot ${isConnected ? "conn" : "disc"}`} />
        <span className="conn-label">{isConnected ? "연결됨" : "연결 중..."}</span>
        {isConnected && (
          <span className={`mode-badge ${drawingMode ? "on" : "off"}`}>
            {drawingMode ? "✦ 드로잉 ON" : "드로잉 OFF"}
          </span>
        )}
      </div>

      <div className="tb-divider" />

      {/* 색상 팔레트 */}
      <div className="tb-section">
        <span className="tb-label">색상</span>
        <div className="color-grid">
          {COLORS.map((c) => (
            <button
              key={c}
              className={`color-swatch ${brushColor === c ? "active" : ""}`}
              style={{ background: c }}
              onClick={() => onColorChange(c)}
            />
          ))}
        </div>
      </div>

      <div className="tb-divider" />

      {/* 브러시 크기 */}
      <div className="tb-section">
        <span className="tb-label">굵기 <em>{brushSize}px</em></span>
        <input
          type="range"
          min={1}
          max={20}
          value={brushSize}
          onChange={(e) => onSizeChange(Number(e.target.value))}
          className="size-slider"
        />
      </div>

      <div className="tb-divider" />

      {/* 액션 버튼 */}
      <div className="tb-section actions">
        {/* 카메라 토글 */}
        <button className={`tb-btn camera-btn ${showCamera ? "cam-on" : "cam-off"}`} onClick={onToggleCamera}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/>
            <circle cx="12" cy="13" r="4"/>
          </svg>
          {showCamera ? "카메라 OFF" : "카메라 ON"}
        </button>

        <button className="tb-btn save-btn" onClick={onSave}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          저장
        </button>
        <button className="tb-btn clear-btn" onClick={onClear}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14H6L5 6"/>
            <path d="M10 11v6M14 11v6"/>
          </svg>
          지우기
        </button>
        <button className="tb-btn reset-btn" onClick={onReset}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="1 4 1 10 7 10"/>
            <path d="M3.51 15a9 9 0 1 0 .49-4.5"/>
          </svg>
          처음으로
        </button>
      </div>
    </div>
  );
}
