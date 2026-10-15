import os
import sys

print("Python executable:", sys.executable)
print("Current working directory:", os.getcwd())

base_dir = os.path.dirname(os.path.abspath(__file__))
print("Base dir of script:", base_dir)

model_candidates = [
    os.path.join(base_dir, "runs", "detect", "train-4", "weights", "best.pt"),
    os.path.join(base_dir, "yolov8s.pt"),
    "runs/detect/train-4/weights/best.pt",
    "yolov8s.pt"
]

for p in model_candidates:
    print(f"Path: {p} -> exists? {os.path.exists(p)}")

try:
    from ultralytics import YOLO
    print("Ultralytics imported successfully.")
    
    target_path = os.path.join(base_dir, "runs", "detect", "train-4", "weights", "best.pt")
    if not os.path.exists(target_path):
        target_path = os.path.join(base_dir, "yolov8s.pt")
        
    print("Attempting to load:", target_path)
    model = YOLO(target_path)
    print("YOLO model loaded successfully!")
    print("Model names:", model.names)
except Exception as e:
    import traceback
    print("Exception loading YOLO:")
    traceback.print_exc()
