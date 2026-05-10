@echo off
echo Installing build deps...
pip install pyinstaller

echo Building Windows .exe...
pyinstaller ^
  --name "Daily Life Tracker" ^
  --windowed ^
  --onedir ^
  --add-data "assets;assets" ^
  --hidden-import PyQt6.QtCharts ^
  --hidden-import supabase ^
  --clean ^
  main.py

echo Done! App is at: dist\Daily Life Tracker\
pause
