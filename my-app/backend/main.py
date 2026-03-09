import cv2
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision as mp_vision
from mediapipe.tasks.python.vision import HandLandmarkerOptions, HandLandmarker
import asyncio
import json
import threading
import time
import urllib.request
import os
import uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pynput import keyboard

# ── FastAPI 앱 ───────────────────────────────────────────────────
app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── 전역 상태 ────────────────────────────────────────────────────
drawing_mode      = False
shift_pressed     = False
finger_paused     = False
connected_clients = []
latest_frame      = None
frame_lock        = threading.Lock()

# ── mediapipe 모델 ───────────────────────────────────────────────
MODEL_PATH = "hand_landmarker.task"
MODEL_URL  = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"

if not os.path.exists(MODEL_PATH):
    print("[모델] 다운로드 중...")
    urllib.request.urlretrieve(MODEL_URL, MODEL_PATH)
    print("[모델] 완료!")

# ── 키보드 ───────────────────────────────────────────────────────
def on_press(key):
    global shift_pressed, drawing_mode
    if key in (keyboard.Key.shift, keyboard.Key.shift_r):
        shift_pressed = True
    if key == keyboard.Key.space and shift_pressed:
        drawing_mode = not drawing_mode
        print(f"[키보드] 드로잉 모드: {'ON' if drawing_mode else 'OFF'}")
        threading.Thread(target=_sync_broadcast_mode, daemon=True).start()

def on_release(key):
    global shift_pressed
    if key in (keyboard.Key.shift, keyboard.Key.shift_r):
        shift_pressed = False

def _sync_broadcast_mode():
    loop = asyncio.new_event_loop()
    loop.run_until_complete(_broadcast_mode())
    loop.close()

async def _broadcast_mode():
    msg = json.dumps({"type": "mode", "drawing": drawing_mode})
    for ws in connected_clients[:]:
        try:
            await ws.send_text(msg)
        except Exception:
            pass

keyboard.Listener(on_press=on_press, on_release=on_release).start()

# ── WebSocket ────────────────────────────────────────────────────
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    connected_clients.append(websocket)
    print("[WebSocket] 연결됨")
    try:
        await websocket.send_text(json.dumps({"type": "mode", "drawing": drawing_mode}))
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        if websocket in connected_clients:
            connected_clients.remove(websocket)
        print("[WebSocket] 종료")

# ── MJPEG 스트림 ─────────────────────────────────────────────────
async def generate_frames():
    while True:
        with frame_lock:
            frame = latest_frame
        if frame is None:
            await asyncio.sleep(0.05)
            continue
        yield (
            b"--frame\r\n"
            b"Content-Type: image/jpeg\r\n\r\n" + frame + b"\r\n"
        )
        await asyncio.sleep(0.033)

@app.get("/video")
async def video_stream():
    return StreamingResponse(
        generate_frames(),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={"Cache-Control": "no-cache"},
    )

@app.get("/health")
def health():
    return {"status": "ok", "drawing_mode": drawing_mode}

# ── FastAPI 서버를 서브 스레드로 실행 ─────────────────────────────
def run_server():
    uvicorn.run(app, host="0.0.0.0", port=8000, log_level="info")

server_thread = threading.Thread(target=run_server, daemon=True)
server_thread.start()

# ── 검지 구부림 감지 ─────────────────────────────────────────────
def is_index_bent(landmarks):
    tip = landmarks[8]
    mid = landmarks[6]
    return tip.y > mid.y + 0.04

# ── 손 추적 루프 (메인 스레드!) ──────────────────────────────────
def hand_tracking_loop():
    global latest_frame, finger_paused

    ws_loop = asyncio.new_event_loop()

    async def send_coords(x, y, active):
        msg = json.dumps({"type": "coords", "x": x, "y": y, "drawing": active})
        for ws in connected_clients[:]:
            try:
                await ws.send_text(msg)
            except Exception:
                pass

    base_options = mp_python.BaseOptions(model_asset_path=MODEL_PATH)
    options = HandLandmarkerOptions(
        base_options=base_options,
        num_hands=1,
        min_hand_detection_confidence=0.7,
        min_hand_presence_confidence=0.5,
        min_tracking_confidence=0.5,
        running_mode=mp_vision.RunningMode.VIDEO,
    )

    cap = cv2.VideoCapture(0)
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)

    print(f"[카메라] 열림: {cap.isOpened()}")
    if not cap.isOpened():
        print("[카메라] 실패! 카메라 권한을 확인하세요.")
        return

    print("[카메라] 손 추적 시작!")
    timestamp_ms = 0

    with HandLandmarker.create_from_options(options) as landmarker:
        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                continue

            h, w = frame.shape[:2]
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            mp_image  = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
            frame     = cv2.flip(frame, 1)

            timestamp_ms += 33
            result = landmarker.detect_for_video(mp_image, timestamp_ms)

            if result.hand_landmarks:
                landmarks = result.hand_landmarks[0]
                connections = [
                    (0,1),(1,2),(2,3),(3,4),
                    (0,5),(5,6),(6,7),(7,8),
                    (0,9),(9,10),(10,11),(11,12),
                    (0,13),(13,14),(14,15),(15,16),
                    (0,17),(17,18),(18,19),(19,20),
                    (5,9),(9,13),(13,17),
                ]

                def lm_px(lm):
                    return (w - int(lm.x * w), int(lm.y * h))

                for a, b in connections:
                    cv2.line(frame, lm_px(landmarks[a]), lm_px(landmarks[b]), (200, 200, 200), 1)
                for lm in landmarks:
                    cv2.circle(frame, lm_px(lm), 3, (0, 255, 136), -1)

                idx_tip = landmarks[8]
                bent = is_index_bent(landmarks)
                finger_paused = bent
                actually_drawing = drawing_mode and not bent

                cx, cy = lm_px(idx_tip)
                if not drawing_mode:
                    color = (100, 100, 100)
                elif bent:
                    color = (0, 100, 255)
                else:
                    color = (0, 255, 136)

                cv2.circle(frame, (cx, cy), 12, color, 2)
                cv2.circle(frame, (cx, cy),  4, color, -1)

                ws_loop.run_until_complete(
                    send_coords(1 - idx_tip.x, idx_tip.y, actually_drawing)
                )
            else:
                finger_paused = False

            # 상태 오버레이
            if not drawing_mode:
                status, color = "DRAWING OFF", (80, 80, 80)
            elif finger_paused:
                status, color = "PAUSED", (0, 100, 255)
            else:
                status, color = "DRAWING ON", (0, 255, 136)

            overlay = frame.copy()
            cv2.rectangle(overlay, (8, 8), (220, 45), (0, 0, 0), -1)
            cv2.addWeighted(overlay, 0.5, frame, 0.5, 0, frame)
            cv2.putText(frame, status, (14, 32), cv2.FONT_HERSHEY_SIMPLEX, 0.8, color, 2)

            _, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 75])
            with frame_lock:
                latest_frame = buf.tobytes()

    cap.release()
    ws_loop.close()

# ── 메인 스레드에서 카메라 실행, 서버는 서브 스레드 ─────────────
if __name__ == "__main__":
    print("[서버] FastAPI 서버 시작 중...")
    time.sleep(1.5)  # 서버 뜰 때까지 잠깐 대기
    print("[카메라] 메인 스레드에서 카메라 시작...")
    hand_tracking_loop()  # 메인 스레드에서 실행!