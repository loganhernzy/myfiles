from PyQt6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton,
    QTableWidget, QTableWidgetItem, QDialog, QFormLayout,
    QLineEdit, QComboBox, QDoubleSpinBox, QDateEdit, QTextEdit,
    QHeaderView, QFrame, QProgressBar, QScrollArea, QCheckBox,
    QListWidget, QListWidgetItem, QSplitter, QMessageBox, QGridLayout
)
from PyQt6.QtCore import Qt, QDate
from PyQt6.QtGui import QColor
from database.local_db import get_connection
from datetime import date


class GoalDialog(QDialog):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setWindowTitle("Add Goal")
        self.setMinimumWidth(400)
        self._build_ui()

    def _build_ui(self):
        layout = QFormLayout(self)
        layout.setSpacing(12)
        layout.setContentsMargins(20, 20, 20, 20)

        self.title = QLineEdit()
        self.title.setPlaceholderText("e.g. Lose 10kg by summer")
        self.category = QComboBox()
        self.category.addItems(["Health", "Fitness", "Finance", "Trading", "Career", "Personal", "Other"])
        self.description = QTextEdit()
        self.description.setMaximumHeight(80)
        self.target_date = QDateEdit(QDate.currentDate().addMonths(3))
        self.target_date.setCalendarPopup(True)
        self.target_value = QDoubleSpinBox()
        self.target_value.setRange(0, 9999999)
        self.target_value.setDecimals(2)
        self.unit = QLineEdit()
        self.unit.setPlaceholderText("e.g. kg, $, trades")

        layout.addRow("Goal Title:", self.title)
        layout.addRow("Category:", self.category)
        layout.addRow("Description:", self.description)
        layout.addRow("Target Date:", self.target_date)
        layout.addRow("Target Value:", self.target_value)
        layout.addRow("Unit:", self.unit)

        btns = QHBoxLayout()
        save = QPushButton("Add Goal")
        save.clicked.connect(self.accept)
        cancel = QPushButton("Cancel")
        cancel.setObjectName("btn_secondary")
        cancel.clicked.connect(self.reject)
        btns.addWidget(cancel)
        btns.addWidget(save)
        layout.addRow(btns)

    def get_data(self) -> dict:
        return {
            "title": self.title.text().strip(),
            "category": self.category.currentText(),
            "description": self.description.toPlainText().strip(),
            "target_date": self.target_date.date().toString("yyyy-MM-dd"),
            "target_value": self.target_value.value(),
            "unit": self.unit.text().strip(),
        }


class HabitDialog(QDialog):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setWindowTitle("Add Habit")
        self.setMinimumWidth(340)
        self._build_ui()

    def _build_ui(self):
        layout = QFormLayout(self)
        layout.setSpacing(12)
        layout.setContentsMargins(20, 20, 20, 20)

        self.name = QLineEdit()
        self.name.setPlaceholderText("e.g. Morning workout, Read 30 min")
        self.category = QComboBox()
        self.category.addItems(["Health", "Fitness", "Learning", "Finance", "Mindset", "Other"])
        self.frequency = QComboBox()
        self.frequency.addItems(["daily", "weekdays", "weekends", "weekly"])

        layout.addRow("Habit Name:", self.name)
        layout.addRow("Category:", self.category)
        layout.addRow("Frequency:", self.frequency)

        btns = QHBoxLayout()
        save = QPushButton("Add Habit")
        save.clicked.connect(self.accept)
        cancel = QPushButton("Cancel")
        cancel.setObjectName("btn_secondary")
        cancel.clicked.connect(self.reject)
        btns.addWidget(cancel)
        btns.addWidget(save)
        layout.addRow(btns)

    def get_data(self) -> dict:
        return {
            "name": self.name.text().strip(),
            "category": self.category.currentText(),
            "frequency": self.frequency.currentText(),
        }


class GoalCard(QFrame):
    def __init__(self, goal: dict, on_update):
        super().__init__()
        self.goal = goal
        self.on_update = on_update
        self.setMinimumHeight(120)
        layout = QVBoxLayout(self)
        layout.setSpacing(6)

        top = QHBoxLayout()
        title = QLabel(goal["title"])
        title.setStyleSheet("font-weight: 700; font-size: 14px;")
        cat = QLabel(goal["category"])
        cat.setStyleSheet("color: #7c7cff; font-size: 11px; padding: 2px 8px; background: #2d2d5e; border-radius: 4px;")
        top.addWidget(title)
        top.addStretch()
        top.addWidget(cat)
        layout.addLayout(top)

        if goal["description"]:
            desc = QLabel(goal["description"])
            desc.setStyleSheet("color: #606080; font-size: 12px;")
            desc.setWordWrap(True)
            layout.addWidget(desc)

        target = goal["target_value"] or 0
        current = goal["current_value"] or 0
        pct = min(int(current / target * 100), 100) if target > 0 else 0

        prog_row = QHBoxLayout()
        bar = QProgressBar()
        bar.setRange(0, 100)
        bar.setValue(pct)
        bar.setFixedHeight(8)
        bar.setTextVisible(False)
        prog_lbl = QLabel(f"{current:.1f} / {target:.1f} {goal['unit'] or ''} ({pct}%)")
        prog_lbl.setStyleSheet("color: #9090b0; font-size: 11px;")
        prog_row.addWidget(bar)
        prog_row.addWidget(prog_lbl)
        layout.addLayout(prog_row)

        bottom = QHBoxLayout()
        date_lbl = QLabel(f"Target: {goal['target_date']}")
        date_lbl.setStyleSheet("color: #606080; font-size: 11px;")
        update_btn = QPushButton("Update Progress")
        update_btn.setFixedWidth(130)
        update_btn.clicked.connect(lambda: self.on_update(goal["id"], current, target))
        bottom.addWidget(date_lbl)
        bottom.addStretch()
        bottom.addWidget(update_btn)
        layout.addLayout(bottom)


class GoalsView(QWidget):
    def __init__(self):
        super().__init__()
        self._build_ui()
        self.refresh()

    def _build_ui(self):
        root = QVBoxLayout(self)
        root.setContentsMargins(24, 24, 24, 24)
        root.setSpacing(16)

        header = QHBoxLayout()
        title = QLabel("Goals & Habits")
        title.setObjectName("section_title")
        add_goal = QPushButton("+ Add Goal")
        add_goal.clicked.connect(self._add_goal)
        add_habit = QPushButton("+ Add Habit")
        add_habit.setObjectName("btn_secondary")
        add_habit.clicked.connect(self._add_habit)
        header.addWidget(title)
        header.addStretch()
        header.addWidget(add_habit)
        header.addWidget(add_goal)
        root.addLayout(header)

        splitter = QSplitter(Qt.Orientation.Horizontal)

        # Goals panel
        goals_widget = QWidget()
        goals_layout = QVBoxLayout(goals_widget)
        goals_layout.setContentsMargins(0, 0, 0, 0)
        goals_layout.addWidget(QLabel("Active Goals"))
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        self.goals_container = QWidget()
        self.goals_inner = QVBoxLayout(self.goals_container)
        self.goals_inner.setAlignment(Qt.AlignmentFlag.AlignTop)
        self.goals_inner.setSpacing(12)
        scroll.setWidget(self.goals_container)
        goals_layout.addWidget(scroll)

        # Habits panel
        habits_widget = QWidget()
        habits_layout = QVBoxLayout(habits_widget)
        habits_layout.setContentsMargins(0, 0, 0, 0)
        today_lbl = QLabel(f"Today's Habits — {date.today().strftime('%B %d, %Y')}")
        habits_layout.addWidget(today_lbl)
        self.habits_list = QVBoxLayout()
        self.habits_list.setAlignment(Qt.AlignmentFlag.AlignTop)
        self.habits_list.setSpacing(8)
        scroll2 = QScrollArea()
        scroll2.setWidgetResizable(True)
        h_container = QWidget()
        h_container.setLayout(self.habits_list)
        scroll2.setWidget(h_container)
        habits_layout.addWidget(scroll2)

        del_habit_btn = QPushButton("Delete Selected Habit")
        del_habit_btn.setObjectName("btn_danger")
        del_habit_btn.clicked.connect(self._delete_habit)
        habits_layout.addWidget(del_habit_btn)

        splitter.addWidget(goals_widget)
        splitter.addWidget(habits_widget)
        splitter.setSizes([500, 300])
        root.addWidget(splitter)

    def refresh(self):
        conn = get_connection()
        goals = conn.execute(
            "SELECT * FROM goals WHERE status = 'active' ORDER BY target_date"
        ).fetchall()
        habits = conn.execute("SELECT * FROM habits ORDER BY name").fetchall()
        today = date.today().isoformat()
        habit_logs = {
            r["habit_id"]: r["completed"]
            for r in conn.execute(
                "SELECT habit_id, completed FROM habit_logs WHERE date = ?", (today,)
            ).fetchall()
        }
        conn.close()

        # Clear goals
        while self.goals_inner.count():
            item = self.goals_inner.takeAt(0)
            if item.widget():
                item.widget().deleteLater()

        for g in goals:
            card = GoalCard(dict(g), self._update_progress)
            self.goals_inner.addWidget(card)

        # Habits
        self._habit_checkboxes = {}
        while self.habits_list.count():
            item = self.habits_list.takeAt(0)
            if item.widget():
                item.widget().deleteLater()

        for h in habits:
            row = QFrame()
            row_layout = QHBoxLayout(row)
            cb = QCheckBox(f"{h['name']}  [{h['category']}]")
            cb.setChecked(bool(habit_logs.get(h["id"], 0)))
            hid = h["id"]
            cb.stateChanged.connect(lambda state, hid=hid: self._toggle_habit(hid, state))
            self._habit_checkboxes[h["id"]] = cb
            row_layout.addWidget(cb)
            self.habits_list.addWidget(row)

    def _toggle_habit(self, habit_id: int, state: int):
        today = date.today().isoformat()
        completed = 1 if state == Qt.CheckState.Checked.value else 0
        conn = get_connection()
        conn.execute(
            """INSERT INTO habit_logs (habit_id, date, completed) VALUES (?, ?, ?)
               ON CONFLICT(habit_id, date) DO UPDATE SET completed = ?""",
            (habit_id, today, completed, completed)
        )
        conn.commit()
        conn.close()

    def _update_progress(self, goal_id: int, current: float, target: float):
        from PyQt6.QtWidgets import QInputDialog
        val, ok = QInputDialog.getDouble(
            self, "Update Progress", "Current value:", current, 0, 9999999, 2
        )
        if ok:
            conn = get_connection()
            status = "completed" if val >= target else "active"
            conn.execute(
                "UPDATE goals SET current_value = ?, status = ?, synced = 0 WHERE id = ?",
                (val, status, goal_id)
            )
            conn.commit()
            conn.close()
            self.refresh()

    def _add_goal(self):
        dlg = GoalDialog(self)
        if dlg.exec() == QDialog.DialogCode.Accepted:
            data = dlg.get_data()
            conn = get_connection()
            conn.execute(
                """INSERT INTO goals (title, category, description, target_date, target_value, unit)
                   VALUES (:title, :category, :description, :target_date, :target_value, :unit)""",
                data
            )
            conn.commit()
            conn.close()
            self.refresh()

    def _add_habit(self):
        dlg = HabitDialog(self)
        if dlg.exec() == QDialog.DialogCode.Accepted:
            data = dlg.get_data()
            conn = get_connection()
            conn.execute(
                "INSERT INTO habits (name, category, frequency) VALUES (:name, :category, :frequency)",
                data
            )
            conn.commit()
            conn.close()
            self.refresh()

    def _delete_habit(self):
        for hid, cb in self._habit_checkboxes.items():
            if cb.hasFocus():
                confirm = QMessageBox.question(self, "Delete", f"Delete habit '{cb.text().split('[')[0].strip()}'?")
                if confirm == QMessageBox.StandardButton.Yes:
                    conn = get_connection()
                    conn.execute("DELETE FROM habits WHERE id = ?", (hid,))
                    conn.commit()
                    conn.close()
                    self.refresh()
                return
