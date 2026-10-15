import requests
import os

url = "http://127.0.0.1:8000/detect"

sample_img = "uploaded_images/381e5c47-4f4e-4643-82ef-2fb80513db72.jpg"
if not os.path.exists(sample_img):
    # Find any jpg in uploaded_images
    files = [f for f in os.listdir("uploaded_images") if f.endswith(".jpg")]
    if files:
        sample_img = os.path.join("uploaded_images", files[0])

print("Testing with sample image:", sample_img)
with open(sample_img, "rb") as f:
    files = {"file": ("test.jpg", f, "image/jpeg")}
    data = {
        "latitude": 13.2916,
        "longitude": 77.7340,
        "road_name": "NH-44"
    }
    res = requests.post(url, files=files, data=data)
    print("Status code:", res.status_code)
    try:
        print("Response JSON:", res.json())
    except Exception:
        print("Response text:", res.text)
