from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI, File, UploadFile, Form
from ultralytics import YOLO
from PIL import Image
import io
import os
import uuid

from database import SessionLocal, Hazard

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

model = YOLO('runs/detect/train-4/weights/best.pt')

CONFIDENCE_THRESHOLD = 0.5
HIGH_DENSITY_THRESHOLD = 8

UPLOAD_DIR = "uploaded_images"
os.makedirs(UPLOAD_DIR, exist_ok=True)

@app.get("/")
def read_root():
    return {"message": "HazardX API is running"}

@app.post("/detect")
async def detect_hazards(
    file: UploadFile = File(...),
    latitude: float = Form(...),
    longitude: float = Form(...)
):
    image_bytes = await file.read()
    image = Image.open(io.BytesIO(image_bytes))

    # Save the uploaded image to disk with a unique filename
    filename = f"{uuid.uuid4()}.jpg"
    filepath = os.path.join(UPLOAD_DIR, filename)
    with open(filepath, "wb") as f:
        f.write(image_bytes)

    results = model(image)

    detections = []
    db = SessionLocal()

    for box in results[0].boxes:
        confidence = float(box.conf[0])
        if confidence < CONFIDENCE_THRESHOLD:
            continue

        hazard_type = model.names[int(box.cls[0])]

        new_hazard = Hazard(
            hazard_type=hazard_type,
            confidence=confidence,
            latitude=latitude,
            longitude=longitude,
            image_path=filepath
        )
        db.add(new_hazard)

        detections.append({
            "class": hazard_type,
            "confidence": confidence,
            "bbox": box.xyxy[0].tolist()
        })

    db.commit()
    db.close()

    count = len(detections)
    if count == 0:
        message = "No hazards detected."
    elif count > HIGH_DENSITY_THRESHOLD:
        message = f"Severe road damage detected — {count} hazards found. This road segment may need urgent attention."
    else:
        message = f"{count} hazard(s) detected."

    return {
            "message": message,
            "hazard_count": count,
            "detections": detections
        }

@app.get("/hazards")
def get_hazards():
    db = SessionLocal()
    hazards = db.query(Hazard).all()
    db.close()

    result = []
    for h in hazards:
        result.append({
            "id": h.id,
            "hazard_type": h.hazard_type,
            "confidence": h.confidence,
            "latitude": h.latitude,
            "longitude": h.longitude,
            "image_path": h.image_path,
            "reported_at": h.reported_at.isoformat()
        })

    return result

    