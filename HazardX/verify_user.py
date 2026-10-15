from datetime import datetime
from database import SessionLocal, User

db = SessionLocal()
try:
    user = db.query(User).filter(User.email == "8.akaash@gmail.com").first()
    if user:
        user.email_verified_at = datetime.utcnow()
        db.commit()
        print(f"Successfully verified user {user.email} (ID {user.id}) at {user.email_verified_at}")
    else:
        print("User 8.akaash@gmail.com not found")
        
    # Also verify any other test users
    for u in db.query(User).filter(User.email.in_(["gmailinvalid@gmail.com", "newuser_2f8821@example.com"])).all():
        u.email_verified_at = datetime.utcnow()
        db.commit()
        print(f"Verified user {u.email}")
finally:
    db.close()
