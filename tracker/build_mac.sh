#!/bin/bash
# Build macOS .app bundle using PyInstaller
set -e

echo "Installing build deps..."
pip install pyinstaller

echo "Building macOS app..."
pyinstaller \
  --name "Daily Life Tracker" \
  --windowed \
  --onedir \
  --add-data "assets:assets" \
  --hidden-import PyQt6.QtCharts \
  --hidden-import supabase \
  --clean \
  main.py

echo "Done! App is at: dist/Daily Life Tracker.app"
