from ultralytics import YOLO

if __name__ == '__main__':
    model = YOLO('yolov8s.pt')  # small model, not nano this time

    results = model.train(
        data='Pothole-detection-2/data.yaml',
        epochs=100,
        imgsz=640
    )