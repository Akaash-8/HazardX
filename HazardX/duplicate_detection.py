"""
HazardX - Duplicate Pothole Detection & Report Linking Engine
=============================================================
Combines:
1. Configurable Geographic Proximity Search (Bounding-box pre-filter + Haversine formula)
2. Normalized Pothole Cropping & Image Processing
3. Perceptual Difference Hash (dHash) for near-identical matching
4. HSV 3D Color-Texture Histogram Correlation
5. Multi-scale ORB (Oriented FAST & Rotated BRIEF) Feature Keypoint & Descriptor Matching
6. Calibrated Multi-Criteria Decision Outcome:
   - "likely_duplicate"
   - "possible_duplicate"
   - "new_pothole"
"""

import os
import math
import json
import logging
from typing import Optional, List, Dict, Tuple, Any
from datetime import datetime
import cv2
import numpy as np
from PIL import Image

logger = logging.getLogger("hazardx.duplicate_detection")

# ----------------- Configuration & Calibration Thresholds -----------------
DUPLICATE_RADIUS_METERS = float(os.getenv("DUPLICATE_RADIUS_METERS", "15.0"))
LIKELY_SIMILARITY_THRESHOLD = float(os.getenv("LIKELY_SIMILARITY_THRESHOLD", "0.75"))
POSSIBLE_SIMILARITY_THRESHOLD = float(os.getenv("POSSIBLE_SIMILARITY_THRESHOLD", "0.42"))
DHASH_IDENTICAL_THRESHOLD = float(os.getenv("DHASH_IDENTICAL_THRESHOLD", "0.90")) # ~6 bit differences out of 64
MAX_CANDIDATES = int(os.getenv("DUPLICATE_MAX_CANDIDATES", "5"))

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CROPS_DIR = os.path.join(BASE_DIR, "uploaded_images", "crops")
os.makedirs(CROPS_DIR, exist_ok=True)


# ----------------- 1. Geographic Distance (Haversine) -----------------
def calculate_haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """
    Computes exact great-circle distance between two GPS coordinates in meters.
    Treats missing or out-of-bound coordinates as infinite distance.
    """
    if lat1 is None or lon1 is None or lat2 is None or lon2 is None:
        return float("inf")
    # Coordinate boundary check
    if not (-90.0 <= lat1 <= 90.0 and -180.0 <= lon1 <= 180.0):
        return float("inf")
    if not (-90.0 <= lat2 <= 90.0 and -180.0 <= lon2 <= 180.0):
        return float("inf")
    # Avoid (0, 0) default coordinates
    if lat1 == 0.0 and lon1 == 0.0:
        return float("inf")
    if lat2 == 0.0 and lon2 == 0.0:
        return float("inf")

    R = 6371000.0  # Earth radius in meters
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)

    a = math.sin(dphi / 2.0)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0)**2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return round(R * c, 2)


def get_bounding_box_filter(lat: float, lon: float, radius_meters: float = DUPLICATE_RADIUS_METERS) -> Tuple[float, float, float, float]:
    """
    Generates bounding box (min_lat, max_lat, min_lon, max_lon) for SQL query indexing.
    """
    delta_lat = radius_meters / 111139.0
    cos_lat = math.cos(math.radians(lat))
    delta_lon = radius_meters / (111139.0 * max(abs(cos_lat), 0.01))
    return (lat - delta_lat, lat + delta_lat, lon - delta_lon, lon + delta_lon)


# ----------------- 2. Image Preprocessing & Cropping -----------------
def extract_pothole_crop(
    image_bgr: np.ndarray,
    bbox: Optional[List[float]] = None,
    padding_pct: float = 0.08
) -> np.ndarray:
    """
    Extracts cropped pothole region based on YOLO bbox [x1, y1, x2, y2].
    Adds boundary margin to capture road rim context.
    If bbox is None or invalid, crops central road region.
    """
    if image_bgr is None or image_bgr.size == 0:
        return np.zeros((128, 128, 3), dtype=np.uint8)

    h, w = image_bgr.shape[:2]
    if bbox and len(bbox) == 4:
        x1, y1, x2, y2 = bbox
        pad_x = (x2 - x1) * padding_pct
        pad_y = (y2 - y1) * padding_pct
        cx1 = max(0, int(x1 - pad_x))
        cy1 = max(0, int(y1 - pad_y))
        cx2 = min(w, int(x2 + pad_x))
        cy2 = min(h, int(y2 + pad_y))

        if cx2 > cx1 + 10 and cy2 > cy1 + 10:
            return image_bgr[cy1:cy2, cx1:cx2]

    # Default: central 80% if no bounding box provided
    margin_x = int(w * 0.1)
    margin_y = int(h * 0.1)
    return image_bgr[margin_y:h-margin_y, margin_x:w-margin_x]


def normalize_image_for_comparison(img_bgr: np.ndarray, target_size=(256, 256)) -> np.ndarray:
    """
    Normalizes resolution and applies CLAHE to the lightness channel in LAB space
    to make visual comparisons illumination-invariant (sunny vs cloudy/overcast).
    """
    if img_bgr is None or img_bgr.size == 0:
        return np.zeros((target_size[1], target_size[0], 3), dtype=np.uint8)

    resized = cv2.resize(img_bgr, target_size, interpolation=cv2.INTER_AREA)
    lab = cv2.cvtColor(resized, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    l_norm = clahe.apply(l)
    normalized_lab = cv2.merge((l_norm, a, b))
    return cv2.cvtColor(normalized_lab, cv2.COLOR_LAB2BGR)


# ----------------- 3. Visual Feature Methods -----------------
def compute_dhash(img_bgr: np.ndarray) -> str:
    """
    Computes 64-bit difference hash (dHash) string.
    Fast, rotation/scale resilient filter for identical or re-compressed uploads.
    """
    if img_bgr is None or img_bgr.size == 0:
        return "0" * 64

    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    resized = cv2.resize(gray, (9, 8), interpolation=cv2.INTER_AREA)
    diff = resized[:, 1:] > resized[:, :-1]
    return "".join(["1" if b else "0" for b in diff.flatten()])


def dhash_similarity(hash1: str, hash2: str) -> float:
    """
    Hamming distance similarity between two 64-bit dHash strings (0.0 to 1.0).
    """
    if not hash1 or not hash2 or len(hash1) != len(hash2):
        return 0.0
    matching_bits = sum(c1 == c2 for c1, c2 in zip(hash1, hash2))
    return round(matching_bits / float(len(hash1)), 4)


def compute_color_histogram(img_bgr: np.ndarray) -> np.ndarray:
    """
    Computes 3D normalized HSV color histogram (8x8x8 bins = 512 features).
    """
    if img_bgr is None or img_bgr.size == 0:
        return np.zeros(512, dtype=np.float32)

    hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    hist = cv2.calcHist([hsv], [0, 1, 2], None, [8, 8, 8], [0, 180, 0, 256, 0, 256])
    hist = cv2.normalize(hist, hist).flatten()
    return hist


def histogram_similarity(hist1: np.ndarray, hist2: np.ndarray) -> float:
    """
    Computes correlation similarity between two normalized color histograms.
    Maps correlation range [-1, 1] to [0.0, 1.0].
    """
    if hist1 is None or hist2 is None or len(hist1) == 0 or len(hist2) == 0:
        return 0.0
    corr = cv2.compareHist(hist1.astype(np.float32), hist2.astype(np.float32), cv2.HISTCMP_CORREL)
    return round(max(0.0, min(1.0, (corr + 1.0) / 2.0)), 4)


def compute_orb_descriptors(img_bgr: np.ndarray, max_features: int = 400) -> Optional[np.ndarray]:
    """
    Extracts ORB binary descriptors for scale- and rotation-invariant keypoint matching.
    """
    if img_bgr is None or img_bgr.size == 0:
        return None
    orb = cv2.ORB_create(nfeatures=max_features, fastThreshold=15)
    kp, des = orb.detectAndCompute(img_bgr, None)
    return des


def orb_similarity(des1: Optional[np.ndarray], des2: Optional[np.ndarray]) -> float:
    """
    Matches ORB descriptors using Brute-Force Matcher with Hamming distance.
    Returns normalized match score in [0.0, 1.0].
    """
    if des1 is None or des2 is None or len(des1) < 5 or len(des2) < 5:
        return 0.0

    try:
        matcher = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
        matches = matcher.match(des1, des2)
        if not matches:
            return 0.0

        good_matches = [m for m in matches if m.distance < 48.0]
        ref_count = max(min(len(des1), len(des2), 60), 10)
        score = len(good_matches) / float(ref_count)
        return round(min(1.0, score), 4)
    except Exception as e:
        logger.debug(f"ORB matching error: {e}")
        return 0.0


# ----------------- 4. Composite Similarity Engine -----------------
def compare_pothole_visuals(
    crop1_bgr: np.ndarray,
    crop2_bgr: np.ndarray,
    hash1: Optional[str] = None,
    hash2: Optional[str] = None
) -> Dict[str, Any]:
    """
    Combines:
    - dHash (perceptual hash)
    - HSV color-texture correlation
    - ORB invariant feature matching
    Returns dictionary with sub-scores and calibrated composite_similarity.
    """
    norm1 = normalize_image_for_comparison(crop1_bgr)
    norm2 = normalize_image_for_comparison(crop2_bgr)

    # 1. dHash
    h1 = hash1 or compute_dhash(norm1)
    h2 = hash2 or compute_dhash(norm2)
    dhash_sim = dhash_similarity(h1, h2)

    # If identical or near-identical image bytes (>= 0.90 dHash match):
    if dhash_sim >= DHASH_IDENTICAL_THRESHOLD:
        return {
            "composite": 0.96,
            "dhash": dhash_sim,
            "color": 0.98,
            "orb": 0.95,
            "is_identical_hash": True
        }

    # 2. Color / Texture Histogram
    hist1 = compute_color_histogram(norm1)
    hist2 = compute_color_histogram(norm2)
    color_sim = histogram_similarity(hist1, hist2)

    # 3. ORB Descriptors
    des1 = compute_orb_descriptors(norm1)
    des2 = compute_orb_descriptors(norm2)
    orb_sim = orb_similarity(des1, des2)

    # Calibrated weighting:
    # ORB keypoint descriptor match (55%) + dHash (25%) + Color histogram (20%)
    composite = 0.55 * orb_sim + 0.25 * dhash_sim + 0.20 * color_sim

    # Safeguard: If ORB keypoint descriptors don't match (< 0.18) and dHash is distinct (< 0.85),
    # the image depicts a DIFFERENT physical defect, even if the pavement color is identical gray asphalt!
    if orb_sim < 0.18 and dhash_sim < 0.85:
        composite = min(composite, 0.35)

    composite = round(min(1.0, max(0.0, composite)), 4)

    return {
        "composite": composite,
        "dhash": dhash_sim,
        "color": color_sim,
        "orb": orb_sim,
        "is_identical_hash": False
    }


def evaluate_duplicate_outcome(
    distance_meters: float,
    visual_similarity: float,
    is_identical_hash: bool = False,
    radius_meters: float = DUPLICATE_RADIUS_METERS
) -> str:
    """
    Decision rule logic combining geographic proximity and visual evidence.
    Outputs:
    - 'likely_duplicate'
    - 'possible_duplicate'
    - 'new_pothole'
    """
    if distance_meters > radius_meters:
        return "new_pothole"

    # Strong evidence
    if is_identical_hash and distance_meters <= radius_meters:
        return "likely_duplicate"

    if visual_similarity >= LIKELY_SIMILARITY_THRESHOLD and distance_meters <= radius_meters:
        return "likely_duplicate"

    # Moderate evidence
    if visual_similarity >= POSSIBLE_SIMILARITY_THRESHOLD and distance_meters <= radius_meters:
        return "possible_duplicate"

    # If visual similarity is below possible threshold (< 0.42), even if nearby on the same road,
    # it is a DIFFERENT distinct pothole!
    return "new_pothole"


# ----------------- 5. Helper to load image / crop from disk -----------------
def load_image_disk(relative_or_abs_path: str) -> Optional[np.ndarray]:
    """
    Loads image from disk given relative web path ('uploaded_images/...') or absolute path.
    """
    if not relative_or_abs_path:
        return None

    path = relative_or_abs_path.replace("\\", "/")
    if os.path.isabs(path) and os.path.exists(path):
        return cv2.imread(path)

    # Check relative to BASE_DIR
    full_path = os.path.join(BASE_DIR, path)
    if os.path.exists(full_path):
        return cv2.imread(full_path)

    # Check directly inside UPLOAD_DIR
    fname = os.path.basename(path)
    up_path = os.path.join(BASE_DIR, "uploaded_images", fname)
    if os.path.exists(up_path):
        return cv2.imread(up_path)

    crop_path = os.path.join(CROPS_DIR, fname)
    if os.path.exists(crop_path):
        return cv2.imread(crop_path)

    return None


# ----------------- 6. Candidate Search in Database -----------------
def search_duplicate_candidates(
    db,
    latitude: float,
    longitude: float,
    query_crop_bgr: np.ndarray,
    query_hash: Optional[str] = None,
    search_radius_meters: float = DUPLICATE_RADIUS_METERS,
    exclude_hazard_id: Optional[int] = None
) -> Dict[str, Any]:
    """
    Executes geographic candidate search and visual comparison against canonical hazards in PostgreSQL.
    """
    from database import Hazard

    # Validate coordinates
    if latitude is None or longitude is None or (latitude == 0.0 and longitude == 0.0):
        return {
            "outcome": "new_pothole",
            "top_candidate": None,
            "candidates": [],
            "search_radius_meters": search_radius_meters,
            "reason": "Missing or invalid geographic coordinates; location evidence insufficient."
        }

    # Bounding box pre-filter for SQL efficiency
    min_lat, max_lat, min_lon, max_lon = get_bounding_box_filter(latitude, longitude, search_radius_meters)

    # Query canonical hazards only (canonical_hazard_id is NULL) within spatial bounding box
    query = (
        db.query(Hazard)
        .filter(Hazard.canonical_hazard_id == None)
        .filter(Hazard.latitude.between(min_lat, max_lat))
        .filter(Hazard.longitude.between(min_lon, max_lon))
    )

    if exclude_hazard_id:
        query = query.filter(Hazard.id != exclude_hazard_id)

    spatial_candidates = query.all()

    candidates = []
    norm_query_crop = normalize_image_for_comparison(query_crop_bgr)
    q_hash = query_hash or compute_dhash(norm_query_crop)

    for h in spatial_candidates:
        dist = calculate_haversine_meters(latitude, longitude, h.latitude, h.longitude)
        if dist > search_radius_meters:
            continue

        # Load candidate crop or original image
        cand_crop_bgr = None
        if h.crop_path:
            cand_crop_bgr = load_image_disk(h.crop_path)

        if cand_crop_bgr is None and h.image_path:
            orig_img = load_image_disk(h.image_path)
            if orig_img is not None:
                cand_crop_bgr = extract_pothole_crop(orig_img)

        if cand_crop_bgr is None:
            # Candidate image missing on disk; cannot compare visually
            continue

        vis_metrics = compare_pothole_visuals(
            norm_query_crop,
            cand_crop_bgr,
            hash1=q_hash,
            hash2=h.perceptual_hash
        )

        vis_sim = vis_metrics["composite"]
        is_ident = vis_metrics["is_identical_hash"]

        # Geographic proximity factor (1.0 at 0m, 0.0 at radius)
        geo_sim = max(0.0, 1.0 - (dist / search_radius_meters))

        # Overall composite score: 70% visual, 30% geographic proximity
        composite_score = round(0.70 * vis_sim + 0.30 * geo_sim, 4)

        outcome_for_cand = evaluate_duplicate_outcome(
            distance_meters=dist,
            visual_similarity=vis_sim,
            is_identical_hash=is_ident,
            radius_meters=search_radius_meters
        )

        norm_p = h.image_path.replace("\\", "/") if h.image_path else None
        crop_p = h.crop_path.replace("\\", "/") if h.crop_path else None

        candidates.append({
            "id": h.id,
            "formatted_id": f"PTH-{str(h.id).padStart(4, '0')}" if hasattr(str(h.id), 'padStart') else f"PTH-{h.id:04d}",
            "hazard_type": h.hazard_type,
            "confidence": h.confidence,
            "severity": h.severity or "MODERATE",
            "status": h.status or "detected",
            "road_name": h.road_name or "Unassigned Corridor",
            "reported_at": h.reported_at.isoformat() if h.reported_at else None,
            "last_reported_at": h.last_reported_at.isoformat() if h.last_reported_at else None,
            "observation_count": h.observation_count or 1,
            "distance_meters": dist,
            "visual_similarity": vis_sim,
            "dhash_similarity": vis_metrics["dhash"],
            "color_similarity": vis_metrics["color"],
            "orb_similarity": vis_metrics["orb"],
            "is_identical_hash": is_ident,
            "composite_score": composite_score,
            "outcome": outcome_for_cand,
            "image_path": norm_p,
            "image_url": f"http://127.0.0.1:8000/{norm_p}" if norm_p else None,
            "crop_path": crop_p,
            "crop_url": f"http://127.0.0.1:8000/{crop_p}" if crop_p else None
        })

    # Sort candidates by composite_score descending
    candidates.sort(key=lambda x: (x["composite_score"], -x["distance_meters"]), reverse=True)

    top_cand = candidates[0] if candidates else None
    overall_outcome = top_cand["outcome"] if top_cand else "new_pothole"

    return {
        "outcome": overall_outcome,
        "top_candidate": top_cand,
        "candidates": candidates[:MAX_CANDIDATES],
        "search_radius_meters": search_radius_meters,
        "total_nearby_hazards": len(candidates)
    }
