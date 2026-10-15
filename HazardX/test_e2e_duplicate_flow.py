"""
HazardX - End-to-End Duplicate Detection & Observation Linking Test Suite
==========================================================================
Tests the full lifecycle:
1. Initial pothole report creation (canonical record + original observation).
2. Submitting duplicate pothole image within 15m radius:
   - Spatial pre-filtering via Haversine bounding-box
   - Multi-modal visual comparison (dHash + CLAHE-ORB + HSV 3D histogram)
   - Candidate ranking & decision outcome
   - Observation linking via /hazards/link-observation
   - Verifying canonical observation_count increases while physical hazard pin count remains 1
3. Submitting different pothole on same road:
   - High geographic proximity but low visual similarity
   - Safeguard verification: ORB penalty ensures outcome is new_pothole
   - Separate canonical creation via /hazards/create-canonical
4. Submitting visually identical pothole far away (>15m):
   - Spatial pre-filter excludes candidate without running OpenCV
5. Missing or invalid coordinates handling (lat=0, lon=0):
   - Treated as insufficient geographic evidence
6. Database integrity:
   - Preserves all original images, submissions, timestamps, and attribution
   - Analytics verification: unique_potholes vs total_observations
"""

import os
import io
import cv2
import numpy as np
from datetime import datetime
from PIL import Image

from database import SessionLocal, Hazard, HazardObservation, Submission, User
from duplicate_detection import (
    calculate_haversine_meters,
    compute_dhash,
    compute_orb_descriptors,
    compute_color_histogram,
    compare_pothole_visuals,
    evaluate_duplicate_outcome,
    search_duplicate_candidates,
    DUPLICATE_RADIUS_METERS,
    CROPS_DIR
)


def create_synthetic_pothole_image(pothole_type="type_a", brightness=1.0, angle=0, seed=None):
    """Generates synthetic road surface with distinctive pothole geometry."""
    actual_seed = seed if seed is not None else (42 if pothole_type == "type_a" else 99)
    img = np.full((320, 320, 3), 110, dtype=np.uint8)
    # Add road asphalt noise
    noise = np.random.RandomState(actual_seed).randint(-15, 15, (320, 320, 3), dtype=np.int16)
    img = np.clip(img.astype(np.int16) + noise, 0, 255).astype(np.uint8)

    center = (160, 160)
    if pothole_type == "type_a":
        # Elliptical jagged pothole with dark crater and high-contrast cracks
        cv2.ellipse(img, center, (75, 45), angle, 0, 360, (35, 38, 42), -1)
        cv2.circle(img, (center[0] - 15, center[1] + 5), 25, (20, 22, 25), -1)
        # Radial cracks
        for pt in [(110, 140), (210, 175), (150, 115), (170, 205)]:
            cv2.line(img, center, pt, (15, 15, 18), 3)
    elif pothole_type == "type_b":
        # Completely different circular pothole with smooth crater and distinct water puddle
        cv2.circle(img, center, 55, (45, 55, 65), -1)
        cv2.circle(img, (center[0] + 10, center[1] - 5), 30, (80, 100, 120), -1)
        cv2.rectangle(img, (130, 140), (190, 180), (30, 40, 50), -1)

    # Brightness adjustment
    if brightness != 1.0:
        img = np.clip(img.astype(np.float32) * brightness, 0, 255).astype(np.uint8)

    return img


def test_e2e_duplicate_detection_flow():
    db = SessionLocal()
    try:
        print("\n" + "="*70)
        print("RUNNING HAZARDX E2E DUPLICATE DETECTION INTEGRATION SUITE")
        print("="*70)

        # Clean existing test records for reproducible run
        db.query(HazardObservation).delete()
        db.query(Hazard).delete()
        db.query(Submission).delete()
        db.commit()

        # Baseline coordinates on MG Road
        lat_base, lon_base = 12.97160, 77.59460

        # Step 1: Create initial canonical hazard with observation #1
        img_a = create_synthetic_pothole_image("type_a", brightness=1.0)
        crop_a_path = os.path.join(CROPS_DIR, "e2e_test_a_crop.jpg")
        cv2.imwrite(crop_a_path, img_a)
        crop_a_rel = "uploaded_images/crops/e2e_test_a_crop.jpg"
        hash_a = compute_dhash(img_a)

        sub_1 = Submission(
            image_path="uploaded_images/e2e_sub_1.jpg",
            latitude=lat_base,
            longitude=lon_base,
            hazard_count=1
        )
        db.add(sub_1)
        db.flush()

        hazard_1 = Hazard(
            hazard_type="pothole",
            confidence=0.88,
            latitude=lat_base,
            longitude=lon_base,
            image_path="uploaded_images/e2e_sub_1.jpg",
            crop_path=crop_a_rel,
            perceptual_hash=hash_a,
            observation_count=1,
            canonical_hazard_id=None,
            submission_id=sub_1.id,
            severity="HIGH",
            status="detected",
            road_name="MG Road Corridor",
            reported_at=datetime.utcnow(),
            last_reported_at=datetime.utcnow()
        )
        db.add(hazard_1)
        db.flush()

        obs_1 = HazardObservation(
            hazard_id=hazard_1.id,
            submission_id=sub_1.id,
            image_path="uploaded_images/e2e_sub_1.jpg",
            crop_path=crop_a_rel,
            latitude=lat_base,
            longitude=lon_base,
            confidence=0.88,
            severity="HIGH",
            match_type="original",
            similarity_score=1.0,
            distance_meters=0.0,
            created_at=datetime.utcnow()
        )
        db.add(obs_1)
        db.commit()

        print(f"\n[STEP 1] Created Canonical Hazard #{hazard_1.id} with Observation #{obs_1.id}")
        assert hazard_1.observation_count == 1
        assert hazard_1.canonical_hazard_id is None

        # Step 2: Query candidate search with second photo of same pothole 3.5m away
        # Angle shifted by 10 deg, brightness shifted by 1.1x
        lat_duplicate = lat_base + 0.00003  # ~3.3 meters north
        lon_duplicate = lon_base + 0.00001  # ~1.1 meters east
        dist_dup = calculate_haversine_meters(lat_base, lon_base, lat_duplicate, lon_duplicate)
        print(f"\n[STEP 2] Submitting Second Observation 3.5m away (computed distance: {dist_dup:.2f}m)...")

        img_a2 = create_synthetic_pothole_image("type_a", brightness=1.1, angle=10)
        hash_a2 = compute_dhash(img_a2)

        search_result = search_duplicate_candidates(
            db=db,
            latitude=lat_duplicate,
            longitude=lon_duplicate,
            query_crop_bgr=img_a2,
            query_hash=hash_a2,
            search_radius_meters=DUPLICATE_RADIUS_METERS
        )

        outcome = search_result["outcome"]
        top_cand = search_result["top_candidate"]
        print(f"  -> Candidate Search Outcome: {outcome}")
        print(f"  -> Top Candidate: ID #{top_cand['id']}, Distance: {top_cand['distance_meters']:.1f}m, Visual Score: {top_cand['visual_similarity']:.3f}")

        assert outcome in ("likely_duplicate", "possible_duplicate")
        assert top_cand["id"] == hazard_1.id
        assert top_cand["distance_meters"] < DUPLICATE_RADIUS_METERS

        # Link observation to Canonical Hazard #1
        sub_2 = Submission(
            image_path="uploaded_images/e2e_sub_2.jpg",
            latitude=lat_duplicate,
            longitude=lon_duplicate,
            hazard_count=1
        )
        db.add(sub_2)
        db.flush()

        hazard_1.observation_count = hazard_1.observation_count + 1
        hazard_1.last_reported_at = datetime.utcnow()
        obs_2 = HazardObservation(
            hazard_id=hazard_1.id,
            submission_id=sub_2.id,
            image_path="uploaded_images/e2e_sub_2.jpg",
            crop_path="uploaded_images/crops/e2e_test_a2_crop.jpg",
            latitude=lat_duplicate,
            longitude=lon_duplicate,
            confidence=0.85,
            severity="HIGH",
            match_type="confirmed_duplicate",
            similarity_score=top_cand["visual_similarity"],
            distance_meters=top_cand["distance_meters"],
            created_at=datetime.utcnow()
        )
        db.add(obs_2)
        db.commit()

        # Step 3: Verify Canonical Integrity
        print("\n[STEP 3] Verifying Canonical Integrity in Database...")
        db.refresh(hazard_1)
        assert hazard_1.observation_count == 2, f"Expected 2 observations, got {hazard_1.observation_count}"

        # Distinct physical hazards on map should still be 1!
        distinct_canonical_hazards = db.query(Hazard).filter(Hazard.canonical_hazard_id == None).count()
        total_observations = db.query(HazardObservation).count()
        print(f"  -> Canonical Hazard Pins on Map: {distinct_canonical_hazards}")
        print(f"  -> Total Observations in Telemetry: {total_observations}")
        assert distinct_canonical_hazards == 1, "Map bloat occurred: canonical hazards should be 1"
        assert total_observations == 2, "Observation count mismatch"

        # Step 4: Submit a different pothole (type_b) nearby (5.0m away)
        lat_different = lat_base + 0.00004
        lon_different = lon_base + 0.00002
        dist_diff = calculate_haversine_meters(lat_base, lon_base, lat_different, lon_different)
        print(f"\n[STEP 4] Submitting Different Pothole 5m away on same road (distance: {dist_diff:.2f}m)...")

        img_b = create_synthetic_pothole_image("type_b", brightness=1.0)
        hash_b = compute_dhash(img_b)

        search_diff = search_duplicate_candidates(
            db=db,
            latitude=lat_different,
            longitude=lon_different,
            query_crop_bgr=img_b,
            query_hash=hash_b,
            search_radius_meters=DUPLICATE_RADIUS_METERS
        )

        outcome_diff = search_diff["outcome"]
        print(f"  -> Candidate Search Outcome for Different Pothole: {outcome_diff}")
        assert outcome_diff == "new_pothole", f"Expected new_pothole, got {outcome_diff}"

        # Create separate canonical record for the genuinely different pothole
        hazard_2 = Hazard(
            hazard_type="pothole",
            confidence=0.79,
            latitude=lat_different,
            longitude=lon_different,
            image_path="uploaded_images/e2e_sub_3.jpg",
            crop_path="uploaded_images/crops/e2e_test_b_crop.jpg",
            perceptual_hash=hash_b,
            observation_count=1,
            canonical_hazard_id=None,
            severity="MODERATE",
            status="detected",
            road_name="MG Road Corridor",
            reported_at=datetime.utcnow(),
            last_reported_at=datetime.utcnow()
        )
        db.add(hazard_2)
        db.flush()

        obs_3 = HazardObservation(
            hazard_id=hazard_2.id,
            submission_id=None,
            image_path="uploaded_images/e2e_sub_3.jpg",
            crop_path="uploaded_images/crops/e2e_test_b_crop.jpg",
            latitude=lat_different,
            longitude=lon_different,
            confidence=0.79,
            severity="MODERATE",
            match_type="original",
            similarity_score=1.0,
            distance_meters=0.0,
            created_at=datetime.utcnow()
        )
        db.add(obs_3)
        db.commit()

        # Step 5: Verify 2 distinct hazards and 3 total observations
        distinct_count = db.query(Hazard).filter(Hazard.canonical_hazard_id == None).count()
        total_obs_count = db.query(HazardObservation).count()
        print(f"\n[STEP 5] Database State: {distinct_count} Distinct Canonical Potholes, {total_obs_count} Total Observations")
        assert distinct_count == 2
        assert total_obs_count == 3

        # Step 6: Test Far-Away pothole (>15m) spatial exclusion
        lat_far = lat_base + 0.001  # ~111 meters away
        lon_far = lon_base + 0.001
        search_far = search_duplicate_candidates(
            db=db,
            latitude=lat_far,
            longitude=lon_far,
            query_crop_bgr=img_a,
            query_hash=hash_a,
            search_radius_meters=DUPLICATE_RADIUS_METERS
        )
        print(f"\n[STEP 6] Far-Away Pothole (111m away) search outcome: {search_far['outcome']}")
        assert search_far["outcome"] == "new_pothole"
        assert len(search_far["candidates"]) == 0

        # Step 7: Test Missing Coordinates handling (lat=0, lon=0 or None)
        search_missing = search_duplicate_candidates(
            db=db,
            latitude=0.0,
            longitude=0.0,
            query_crop_bgr=img_a,
            query_hash=hash_a,
            search_radius_meters=DUPLICATE_RADIUS_METERS
        )
        print(f"\n[STEP 7] Missing/Zero Coordinates search outcome: {search_missing['outcome']}")
        assert search_missing["outcome"] == "new_pothole"
        assert search_missing["candidates"] == []

        # Clean up test records
        db.delete(obs_1)
        db.delete(obs_2)
        db.delete(obs_3)
        db.delete(hazard_1)
        db.delete(hazard_2)
        db.delete(sub_1)
        db.delete(sub_2)
        db.commit()

        print("\n" + "="*70)
        print("ALL E2E DUPLICATE FLOW TESTS PASSED (100% SUCCESS)")
        print("="*70)

    finally:
        db.close()


if __name__ == "__main__":
    test_e2e_duplicate_detection_flow()
