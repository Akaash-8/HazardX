import requests
import os

url = "http://127.0.0.1:8000/detect"

presets = [
    "uploaded_images/381e5c47-4f4e-4643-82ef-2fb80513db72.jpg",
    "uploaded_images/335f1f93-a294-4f5a-82ab-9687a4884ce2.jpg",
    "uploaded_images/6a6c91c7-4623-4ece-a93b-2f5bbe91968b.jpg"
]

for p in presets:
    if not os.path.exists(p):
        print(f"Preset {p} NOT FOUND on disk!")
        continue
    with open(p, "rb") as f:
        files = {"file": (os.path.basename(p), f, "image/jpeg")}
        data = {"latitude": 13.29, "longitude": 77.73, "road_name": "Test Road"}
        res = requests.post(url, files=files, data=data)
        print(f"\nTesting {p}:")
        print("Status:", res.status_code)
        if res.status_code == 200:
            d = res.json()
            print("Message:", d.get("message"))
            print("Hazards found:", d.get("hazard_count"))
            print("Model available:", d.get("model_available"))
        else:
            print("Error:", res.text)
