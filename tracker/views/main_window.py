import os
from PyQt6.QtWidgets import (
    QMainWindow, QWidget, QHBoxLayout, QVBoxLayout,
    QPushButton, QLabel, QStackedWidget, QFrame, QStatusBar
)
from PyQt6.QtCore import Qt, QTimer
from PyQt6.QtGui import QFont, QIcon

from views.trading_view import TradingView
from views.gym_view import GymView
from views.diet_view import DietView
from views.goals_view import GoalsView
from views.money_view import MoneyView
from config import SYNC_ENABLED


NAV_ITEMS = [
    ("Trading", "📈"),
    ("Gym", "💪"),
    ("Diet", "🥗"),
    ("Goals", "🎯"),
    ("Money", "💰"),
]


class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("Daily Life Tracker")
        self.setMinimumSize(1100, 700)
        self.resize(1280, 800)
        self._build_ui()
        self._nav_buttons[0].click()

        if SYNC_ENABLED:
            self._start_sync_timer()

    def _build_ui(self):
        central = QWidget()
        self.setCentralWidget(central)
        root = QHBoxLayout(central)
        root.setContentsMargins(0, 0, 0, 0)
        root.setSpacing(0)

        # Sidebar
        sidebar = QWidget()
        sidebar.setObjectName("sidebar")
        sidebar_layout = QVBoxLayout(sidebar)
        sidebar_layout.setContentsMargins(8, 0, 8, 16)
        sidebar_layout.setSpacing(4)

        app_title = QLabel("Daily Tracker")
        app_title.setObjectName("app_title")
        sidebar_layout.addWidget(app_title)

        self._nav_buttons = []
        self.stack = QStackedWidget()

        views = [TradingView(), GymView(), DietView(), GoalsView(), MoneyView()]

        for i, ((name, icon), view) in enumerate(zip(NAV_ITEMS, views)):
            btn = QPushButton(f"  {icon}  {name}")
            btn.setCheckable(False)
            btn.setProperty("active", "false")
            btn.clicked.connect(lambda checked, idx=i: self._navigate(idx))
            sidebar_layout.addWidget(btn)
            self._nav_buttons.append(btn)
            self.stack.addWidget(view)

        sidebar_layout.addStretch()

        sync_lbl = QLabel("☁ Cloud sync ON" if SYNC_ENABLED else "● Local only")
        sync_lbl.setStyleSheet(
            f"color: {'#50ff90' if SYNC_ENABLED else '#606080'}; font-size: 11px; padding: 8px 16px;"
        )
        sidebar_layout.addWidget(sync_lbl)

        root.addWidget(sidebar)

        # Divider
        line = QFrame()
        line.setFrameShape(QFrame.Shape.VLine)
        line.setStyleSheet("background-color: #2a2a4a; width: 1px;")
        root.addWidget(line)

        root.addWidget(self.stack)

        # Status bar
        self.status_bar = QStatusBar()
        self.status_bar.setStyleSheet("background-color: #16162a; color: #606080; font-size: 11px;")
        self.setStatusBar(self.status_bar)
        self.status_bar.showMessage("Ready")

    def _navigate(self, index: int):
        self.stack.setCurrentIndex(index)
        for i, btn in enumerate(self._nav_buttons):
            btn.setProperty("active", "true" if i == index else "false")
            btn.style().unpolish(btn)
            btn.style().polish(btn)
        name = NAV_ITEMS[index][0]
        self.status_bar.showMessage(f"Viewing: {name}")

    def _start_sync_timer(self):
        from database.cloud_sync import push_pending
        self._sync_timer = QTimer(self)
        self._sync_timer.timeout.connect(self._do_sync)
        self._sync_timer.start(300_000)  # sync every 5 minutes

    def _do_sync(self):
        from database.cloud_sync import push_pending
        from threading import Thread
        Thread(target=push_pending, daemon=True).start()
        self.status_bar.showMessage("Syncing to cloud...", 3000)
