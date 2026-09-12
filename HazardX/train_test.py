from ultralytics import YOLO

if __name__ == '__main__':
    model = YOLO('yolov8n.pt')

    results = model.train(
        data='Pothole-detection-2/data.yaml',
        epochs=5,
        imgsz=640
    )