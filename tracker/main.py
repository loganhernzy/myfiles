import sys
import os

# Allow imports from tracker/ root
sys.path.insert(0, os.path.dirname(__file__))

from PyQt6.QtWidgets import QApplication
from PyQt6.QtGui import QFont
from database.local_db import init_db
from views.main_window import MainWindow


def load_stylesheet() -> str:
    qss_path = os.path.join(os.path.dirname(__file__), "assets", "styles.qss")
    if os.path.exists(qss_path):
        with open(qss_path, "r") as f:
            return f.read()
    return ""


def main():
    app = QApplication(sys.argv)
    app.setApplicationName("Daily Life Tracker")
    app.setOrganizationName("DailyTracker")

    font = QFont("Segoe UI", 10)
    app.setFont(font)

    init_db()

    stylesheet = load_stylesheet()
    if stylesheet:
        app.setStyleSheet(stylesheet)

    window = MainWindow()
    window.show()

    sys.exit(app.exec())


if __name__ == "__main__":
    main()
