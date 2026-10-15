import requests

BASE_URL = "http://127.0.0.1:8000"

def test_endpoints():
    print("1. Testing root endpoint...")
    r = requests.get(f"{BASE_URL}/")
    print(r.status_code, r.json())
    assert r.status_code == 200

    print("\n2. Testing login with initial surveyor...")
    r = requests.post(f"{BASE_URL}/auth/login", json={
        "email": "surveyor@hazardx.org",
        "password": "Surveyor#2026"
    })
    print(r.status_code, r.json())
    assert r.status_code == 200
    token = r.json()["token"]

    print("\n3. Testing /auth/me with bearer token...")
    headers = {"Authorization": f"Bearer {token}"}
    r = requests.get(f"{BASE_URL}/auth/me", headers=headers)
    print(r.status_code, r.json())
    assert r.status_code == 200

    print("\n4. Testing /users/me/contributions...")
    r = requests.get(f"{BASE_URL}/users/me/contributions", headers=headers)
    data = r.json()
    print("Status:", r.status_code, "Hazards count:", len(data.get("hazards", [])))
    assert r.status_code == 200

    print("\n5. Testing register new user...")
    test_email = "contributor1@hazardx.org"
    r = requests.post(f"{BASE_URL}/auth/register", json={
        "email": test_email,
        "password": "SecurePassword123",
        "display_name": "Rohan M. (Road Scout)"
    })
    if r.status_code == 400 and "already exists" in r.text:
        print("User already registered, logging in...")
        r = requests.post(f"{BASE_URL}/auth/login", json={
            "email": test_email,
            "password": "SecurePassword123"
        })
    print(r.status_code, r.json()["user"])
    assert r.status_code == 200

    print("\n6. Testing /contributors leaderboard...")
    r = requests.get(f"{BASE_URL}/contributors")
    print("Total contributors:", len(r.json()))
    for c in r.json():
        print(f" - {c['display_name']}: Score {c['stats']['contribution_score']}, Tier: {c['stats']['tier']}, Reliability: {c['stats']['reliability_score']}%")

    print("\n7. Testing /detect with authenticated user...")
    login_res = requests.post(f"{BASE_URL}/auth/login", json={
        "email": test_email,
        "password": "SecurePassword123"
    }).json()
    user_token = login_res["token"]

    import glob
    sample_imgs = glob.glob("uploaded_images/*.jpg")
    if sample_imgs:
        with open(sample_imgs[0], "rb") as f:
            r = requests.post(
                f"{BASE_URL}/detect",
                files={"file": ("pothole_survey.jpg", f, "image/jpeg")},
                data={"latitude": 13.2916, "longitude": 77.7340, "road_name": "NH-44 Airport Corridor"},
                headers={"Authorization": f"Bearer {user_token}"}
            )
            print("Detect response status:", r.status_code)
            res_data = r.json()
            print("Hazards detected:", res_data["hazard_count"], "User ID linked:", res_data["user_id"])
            assert res_data["user_id"] == 2

    # Check updated stats
    me_res = requests.get(f"{BASE_URL}/auth/me", headers={"Authorization": f"Bearer {user_token}"}).json()
    print("Updated Contributor stats:", me_res["stats"])
    assert me_res["stats"]["total_uploads"] >= 1

    print("\nALL BACKEND API & INFERENCE TESTS PASSED SUCCESSFULLY!")

if __name__ == "__main__":
    test_endpoints()
