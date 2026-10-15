from database import SessionLocal, Hazard, Submission

db = SessionLocal()
try:
    hazards = db.query(Hazard).all()
    h_updated = 0
    for h in hazards:
        if h.image_path and "\\" in h.image_path:
            h.image_path = h.image_path.replace("\\", "/")
            h_updated += 1

    subs = db.query(Submission).all()
    s_updated = 0
    for s in subs:
        if s.image_path and "\\" in s.image_path:
            s.image_path = s.image_path.replace("\\", "/")
            s_updated += 1

    db.commit()
    print(f"Migration: Normalized {h_updated} hazard records and {s_updated} submission records.")
finally:
    db.close()
