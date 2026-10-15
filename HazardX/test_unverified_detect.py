import requests
from auth import create_access_token

token = create_access_token(5, "8.akaash@gmail.com") # User 5 is unverified
headers = {"Authorization": f"Bearer {token}"}

url = "http://127.0.0.1:8000/detect"
preset = "uploaded_images/381e5c47-4f4e-4643-82ef-2fb80513db72.jpg"

with open(preset, "rb") as f:
    files = {"file": ("preset.jpg", f, "image/jpeg")}
    data = {"latitude": 13.29, "longitude": 77.73, "road_name": "NH-44"}
    res = requests.post(url, files=files, data=data, headers=headers)
    print("Status code with unverified user token:", res.status_code)
    print("Response JSON:", res.json())
