@echo off
cd /d "%~dp0"
netstat -ano | findstr :5432 >nul
if errorlevel 1 (
    echo Starting PostgreSQL service...
    "D:\PostgreSQL\pgsql\bin\pg_ctl.exe" start -D "C:\Program Files\PostgreSQL\18\data" -l "D:\PostgreSQL\logfile.txt"
)
call hazardx-env\Scripts\activate
python -m uvicorn main:app --reload