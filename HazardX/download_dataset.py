import os
from roboflow import Roboflow

api_key = os.getenv("ROBOFLOW_API_KEY", "your_roboflow_api_key_here")
rf = Roboflow(api_key=api_key)
project = rf.workspace("indian-institute-of-technology-madras-xamot").project("pothole-detection-huf2x")
version = project.version(2)
dataset = version.download("yolov8")