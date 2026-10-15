from database import SessionLocal, User, Submission

db = SessionLocal()
print("=== USERS ===")
for u in db.query(User).all():
    print(f"ID: {u.id} | Email: {u.email} | Name: {u.display_name} | Verified: {u.email_verified_at}")

print("\n=== RECENT SUBMISSIONS ===")
for s in db.query(Submission).order_by(Submission.id.desc()).limit(10):
    print(f"ID: {s.id} | UserID: {s.user_id} | Hazards: {s.hazard_count} | Valid: {s.is_valid_detection} | Created: {s.created_at}")
