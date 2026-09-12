from sqlalchemy import create_engine, Column, Integer, String, Float, DateTime
from sqlalchemy.orm import declarative_base, sessionmaker
from datetime import datetime

# Connection string: postgresql://username:password@host:port/database_name
DATABASE_URL = "postgresql://postgres:8008@localhost:5432/hazardx"

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(bind=engine)
Base = declarative_base()

class Hazard(Base):
    __tablename__ = "hazards"

    id = Column(Integer, primary_key=True, index=True)
    hazard_type = Column(String, nullable=False)      # e.g. "pothole"
    confidence = Column(Float, nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    reported_at = Column(DateTime, default=datetime.utcnow)
    image_path = Column(String, nullable=True)

# This actually creates the table in your database, if it doesn't exist yet
Base.metadata.create_all(bind=engine)