import os
import hashlib
import requests
from database import SessionLocal, Hazard, Submission, User
from auth import create_access_token

BASE_URL = "http://127.0.0.1:8000"

def get_auth_token():
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == "8.akaash@gmail.com").first()
        if not user:
            user = db.query(User).filter(User.email_verified_at.isnot(None)).first()
        assert user is not None, "A verified test user must exist in PostgreSQL"
        return create_access_token(user.id, user.email)
    finally:
        db.close()

def run_e2e_test():
    print("=== HAZARDX END-TO-END IMAGE PERSISTENCE & AUDIT TEST ===")
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}

    # 3 visibly distinct road survey test images
    img_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "Pothole-detection-2", "test", "images")
    test_files = [
        ("pa129_jpg.rf.f6253d381ab380584bc0f76a292b99be.jpg", 13.0452, 77.5891, "Bellary Express Corridor - KM 8.4"),
        ("pa508_jpg.rf.565e9360d5d033100e0c16fe348b4686.jpg", 12.9351, 77.6245, "Koramangala 80ft Ring Highway"),
        ("img-559_jpg.rf.111caf6ecadeca4cfafceb2690e200db.jpg", 13.1982, 77.7051, "Devanahalli International Airport Link")
    ]

    uploaded_records = []

    for idx, (filename, lat, lng, road) in enumerate(test_files, start=1):
        path = os.path.join(img_dir, filename)
        assert os.path.exists(path), f"Test image {filename} missing"
        with open(path, "rb") as f:
            raw_bytes = f.read()
        file_md5 = hashlib.md5(raw_bytes).hexdigest()
        print(f"\n[Test {idx}] Uploading: {filename} (Size: {len(raw_bytes)} bytes, MD5: {file_md5[:8]})")

        files = {"file": (filename, raw_bytes, "image/jpeg")}
        data = {
            "latitude": str(lat),
            "longitude": str(lng),
            "road_name": road
        }

        resp = requests.post(f"{BASE_URL}/detect", files=files, data=data, headers=headers)
        assert resp.status_code == 200, f"Upload failed: {resp.status_code} - {resp.text}"
        res_json = resp.json()

        assert "image_path" in res_json, "Response missing image_path"
        assert "image_url" in res_json, "Response missing image_url"
        assert "submission_id" in res_json, "Response missing submission_id"
        assert res_json["image_path"].startswith("uploaded_images/"), f"Invalid path format: {res_json['image_path']}"
        assert "\\" not in res_json["image_path"], f"Path contains backslashes: {res_json['image_path']}"

        stored_rel_path = res_json["image_path"]
        stored_full_disk = os.path.join(os.path.dirname(os.path.abspath(__file__)), stored_rel_path.replace("/", os.sep))
        assert os.path.exists(stored_full_disk), f"File was not saved to disk at {stored_full_disk}"

        # Verify disk MD5 matches uploaded raw bytes
        with open(stored_full_disk, "rb") as sf:
            stored_bytes = sf.read()
        stored_md5 = hashlib.md5(stored_bytes).hexdigest()
        assert stored_md5 == file_md5, f"Stored file MD5 mismatch! Uploaded: {file_md5}, Stored: {stored_md5}"

        # Verify static file server serves this image
        img_resp = requests.get(res_json["image_url"])
        assert img_resp.status_code == 200, f"Static route failed to serve {res_json['image_url']}"
        assert "image" in img_resp.headers.get("content-type", ""), "Invalid content-type served"

        uploaded_records.append({
            "filename": filename,
            "submission_id": res_json["submission_id"],
            "image_path": stored_rel_path,
            "image_url": res_json["image_url"],
            "lat": lat,
            "lng": lng,
            "road": road,
            "md5": file_md5
        })
        print(f"  -> SUCCESS: Submission #{res_json['submission_id']} saved as {stored_rel_path}")

    # Confirm all 3 uploads have completely distinct storage keys and filenames
    stored_paths = [r["image_path"] for r in uploaded_records]
    assert len(set(stored_paths)) == 3, f"Non-unique image paths assigned! {stored_paths}"
    print("\n[Audit] Verified: 3 distinct files produced 3 completely distinct storage paths.")

    # Query PostgreSQL directly to verify database records
    db = SessionLocal()
    try:
        for rec in uploaded_records:
            sub = db.query(Submission).filter(Submission.id == rec["submission_id"]).first()
            assert sub is not None, f"Submission #{rec['submission_id']} missing in DB"
            assert sub.image_path == rec["image_path"], f"Submission image_path mismatch: {sub.image_path} vs {rec['image_path']}"

            hazards = db.query(Hazard).filter(Hazard.submission_id == rec["submission_id"]).all()
            print(f"  -> DB Check: Sub #{sub.id} has {len(hazards)} hazards. Road: '{sub.hazards[0].road_name if hazards else 'N/A'}'")
            for h in hazards:
                assert h.image_path == rec["image_path"], f"Hazard #{h.id} image_path mismatch: {h.image_path}"
    finally:
        db.close()

    # Query GET /hazards API to verify JSON response structure
    hazards_resp = requests.get(f"{BASE_URL}/hazards")
    assert hazards_resp.status_code == 200, f"/hazards returned {hazards_resp.status_code}"
    hazards_list = hazards_resp.json()
    print(f"\n[API Check] GET /hazards returned {len(hazards_list)} defect records.")

    for rec in uploaded_records:
        matching = [h for h in hazards_list if h.get("submission_id") == rec["submission_id"]]
        if matching:
            assert matching[0]["image_path"] == rec["image_path"], "API returned wrong image_path"
            assert "\\" not in matching[0]["image_path"], "API returned backslashes in image_path"
            print(f"  -> API Record: Sub #{rec['submission_id']} exposes image_path='{matching[0]['image_path']}'")

    # Test invalid upload: 0-byte file
    print("\n[Security & Validation] Testing 0-byte empty file upload...")
    empty_resp = requests.post(
        f"{BASE_URL}/detect",
        files={"file": ("empty.jpg", b"", "image/jpeg")},
        data={"latitude": "13.0", "longitude": "77.0"},
        headers=headers
    )
    assert empty_resp.status_code == 400, f"Expected 400 for empty file, got {empty_resp.status_code}"
    print("  -> Passed: Rejected empty file with 400 Bad Request.")

    # Test invalid upload: non-image corrupted bytes
    print("[Security & Validation] Testing corrupt non-image bytes upload...")
    corrupt_resp = requests.post(
        f"{BASE_URL}/detect",
        files={"file": ("fake.jpg", b"NOT_AN_IMAGE_PAYLOAD_12345", "image/jpeg")},
        data={"latitude": "13.0", "longitude": "77.0"},
        headers=headers
    )
    assert corrupt_resp.status_code == 400, f"Expected 400 for corrupt file, got {corrupt_resp.status_code}"
    print("  -> Passed: Rejected corrupted non-image file with 400 Bad Request.")

    print("\n=== ALL E2E PERSISTENCE & AUDIT TESTS PASSED WITH 100% SUCCESS ===")

if __name__ == "__main__":
    run_e2e_test()
