"""
PothSheba — Python YOLOv8 + DeepSORT/ByteTrack WebSocket Edge Server
====================================================================
Streams real-time object detections to the PothSheba frontend via WebSocket.

Usage:
  1. pip install -r server/requirements.txt
  2. python server/yolo_ws_server.py --source 0 --camera cam_farmgate_01
     (--source can be 0 for webcam, path/to/video.mp4, or rtsp://...)
  3. In PothSheba UI -> AI & Decision Engine -> Connect YOLOv8 Server (ws://localhost:8765)
"""

import argparse
import asyncio
import json
import time
import cv2
import websockets
from ultralytics import YOLO

LABEL_MAP = {
    "car": "Car",
    "bus": "Bus",
    "truck": "Truck",
    "motorcycle": "Car",
    "ambulance": "Ambulance",
    "fire truck": "Fire Truck",
    "pothole": "Pothole",
    "accident": "Accident",
}


async def stream_detections(websocket, source, camera_id: str, model_path: str):
    model = YOLO(model_path)
    cap = cv2.VideoCapture(int(source) if str(source).isdigit() else source)
    print(f"[PothSheba Edge] Streaming {source} -> {camera_id}")

    try:
        while cap.isOpened():
            t0 = time.time()
            ret, frame = cap.read()
            if not ret:
                if not str(source).isdigit():
                    cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                    continue
                break

            frame = cv2.resize(frame, (640, 380))
            results = model.track(frame, persist=True, verbose=False)[0]

            detections = []
            if results.boxes is not None:
                for idx, box in enumerate(results.boxes):
                    x1, y1, x2, y2 = box.xyxy[0].tolist()
                    raw_name = model.names[int(box.cls[0])].lower()
                    label = LABEL_MAP.get(raw_name, "Car")
                    conf = round(float(box.conf[0]), 2)
                    track_id = int(box.id[0]) if box.id is not None else idx + 1
                    lane = "Northbound Lane A" if x1 < 320 else "Southbound Lane B"

                    detections.append({
                        "objectId": f"obj_{track_id}",
                        "label": label,
                        "confidence": conf,
                        "bbox": {
                            "x": int(x1),
                            "y": int(y1),
                            "w": int(max(12, x2 - x1)),
                            "h": int(max(12, y2 - y1)),
                        },
                        "lane": lane,
                    })

            elapsed_ms = max(1, int((time.time() - t0) * 1000))
            fps = min(30, max(1, int(1000 / elapsed_ms)))

            payload = {
                "camera_id": camera_id,
                "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                "fps": fps,
                "latency_ms": elapsed_ms,
                "night_mode": False,
                "low_light_enhanced": False,
                "detections": detections,
                "tracks": [],
            }

            await websocket.send(json.dumps(payload))
            await asyncio.sleep(0.03)
    finally:
        cap.release()


async def main():
    parser = argparse.ArgumentParser(description="PothSheba YOLOv8 WebSocket Edge Server")
    parser.add_argument("--source", default="0", help="Webcam index (0), video path, or RTSP URL")
    parser.add_argument("--camera", default="cam_farmgate_01", help="Target PothSheba camera_id")
    parser.add_argument("--model", default="yolov8n.pt", help="YOLOv8 weights file")
    parser.add_argument("--port", type=int, default=8765, help="WebSocket port")
    args = parser.parse_args()

    async def handler(ws):
        await stream_detections(ws, args.source, args.camera, args.model)

    print(f"[PothSheba Edge] Listening on ws://0.0.0.0:{args.port}")
    async with websockets.serve(handler, "0.0.0.0", args.port):
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
