from roboflow import Roboflow

rf = Roboflow(api_key="amlPGWpPR5kcnSXvhj0P")
project = rf.workspace("indian-institute-of-technology-madras-xamot").project("pothole-detection-huf2x")
version = project.version(2)
dataset = version.download("yolov8")