from database import SessionLocal, User, Hazard, Submission
from auth import hash_password
from datetime import datetime

def seed_initial_contributor():
    db = SessionLocal()
    try:
        user_count = db.query(User).count()
        if user_count == 0:
            print("Creating initial verified contributor account...")
            user = User(
                email="surveyor@hazardx.org",
                display_name="Akaash (Lead Surveyor)",
                hashed_password=hash_password("Surveyor#2026"),
                bio="Senior Geospatial Road Inspector with 400+ km of automated survey coverage.",
                role="contributor",
                created_at=datetime(2026, 5, 12, 10, 0, 0)
            )
            db.add(user)
            db.commit()
            db.refresh(user)

            # Associate existing 130 unassigned hazards with this initial contributor
            hazards = db.query(Hazard).filter(Hazard.user_id.is_(None)).all()
            print(f"Associating {len(hazards)} existing hazards with initial contributor...")
            
            # Create a base survey submission for these hazards
            submission = Submission(
                user_id=user.id,
                image_path="uploaded_images/381e5c47-4f4e-4643-82ef-2fb80513db72.jpg",
                latitude=13.2916,
                longitude=77.7340,
                hazard_count=len(hazards),
                is_valid_detection=True,
                created_at=datetime(2026, 10, 6, 15, 0, 0)
            )
            db.add(submission)
            db.commit()
            db.refresh(submission)

            for h in hazards:
                h.user_id = user.id
                h.submission_id = submission.id
                if not h.severity:
                    h.severity = "CRITICAL" if h.confidence >= 0.82 else ("HIGH" if h.confidence >= 0.7 else "MODERATE")
                if not h.status:
                    h.status = "verified"

            db.commit()
            print("Initial contributor and hazard associations seeded successfully!")
        else:
            print(f"Users already exist ({user_count} found). Skipping seed.")
    finally:
        db.close()

if __name__ == "__main__":
    seed_initial_contributor()
