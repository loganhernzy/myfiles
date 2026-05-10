from PyQt6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton,
    QTableWidget, QTableWidgetItem, QDialog, QFormLayout,
    QLineEdit, QComboBox, QSpinBox, QDoubleSpinBox, QDateEdit,
    QTextEdit, QHeaderView, QSplitter, QListWidget, QListWidgetItem,
    QMessageBox, QFrame
)
from PyQt6.QtCore import Qt, QDate
from database.local_db import get_connection


class ExerciseRow(QWidget):
    def __init__(self, parent=None):
        super().__init__(parent)
        layout = QHBoxLayout(self)
        layout.setContentsMargins(0, 0, 0, 0)
        self.name = QLineEdit()
        self.name.setPlaceholderText("Exercise name")
        self.sets = QSpinBox()
        self.sets.setRange(0, 100)
        self.reps = QSpinBox()
        self.reps.setRange(0, 1000)
        self.weight = QDoubleSpinBox()
        self.weight.setRange(0, 9999)
        self.weight.setSuffix(" kg")
        self.duration = QSpinBox()
        self.duration.setRange(0, 300)
        self.duration.setSuffix(" min")
        for w in [self.name, self.sets, self.reps, self.weight, self.duration]:
            layout.addWidget(w)

    def get_data(self) -> dict:
        return {
            "name": self.name.text().strip(),
            "sets": self.sets.value(),
            "reps": self.reps.value(),
            "weight": self.weight.value(),
            "duration_min": self.duration.value(),
        }


class WorkoutDialog(QDialog):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setWindowTitle("Log Workout")
        self.setMinimumWidth(600)
        self.exercise_rows = []
        self._build_ui()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        layout.setSpacing(12)
        layout.setContentsMargins(20, 20, 20, 20)

        form = QFormLayout()
        self.date_edit = QDateEdit(QDate.currentDate())
        self.date_edit.setCalendarPopup(True)
        self.workout_name = QLineEdit()
        self.workout_name.setPlaceholderText("e.g. Push Day, Leg Day")
        self.category = QComboBox()
        self.category.addItems(["Strength", "Cardio", "Flexibility", "HIIT", "Sport", "Other"])
        self.notes = QTextEdit()
        self.notes.setMaximumHeight(60)
        self.notes.setPlaceholderText("General notes...")

        form.addRow("Date:", self.date_edit)
        form.addRow("Workout Name:", self.workout_name)
        form.addRow("Category:", self.category)
        form.addRow("Notes:", self.notes)
        layout.addLayout(form)

        # Exercise header
        hdr = QHBoxLayout()
        hdr.addWidget(QLabel("Exercises"))
        add_ex = QPushButton("+ Add Exercise")
        add_ex.clicked.connect(self._add_exercise_row)
        hdr.addStretch()
        hdr.addWidget(add_ex)
        layout.addLayout(hdr)

        col_labels = QHBoxLayout()
        for lbl in ["Name", "Sets", "Reps", "Weight", "Duration"]:
            col_labels.addWidget(QLabel(lbl))
        layout.addLayout(col_labels)

        self.exercises_container = QVBoxLayout()
        self.exercises_container.setSpacing(6)
        layout.addLayout(self.exercises_container)
        self._add_exercise_row()

        btns = QHBoxLayout()
        save = QPushButton("Save Workout")
        save.clicked.connect(self.accept)
        cancel = QPushButton("Cancel")
        cancel.setObjectName("btn_secondary")
        cancel.clicked.connect(self.reject)
        btns.addWidget(cancel)
        btns.addWidget(save)
        layout.addLayout(btns)

    def _add_exercise_row(self):
        row = ExerciseRow()
        self.exercise_rows.append(row)
        self.exercises_container.addWidget(row)

    def get_data(self) -> dict:
        return {
            "date": self.date_edit.date().toString("yyyy-MM-dd"),
            "name": self.workout_name.text().strip(),
            "category": self.category.currentText(),
            "notes": self.notes.toPlainText().strip(),
            "exercises": [r.get_data() for r in self.exercise_rows if r.name.text().strip()],
        }


class GymView(QWidget):
    def __init__(self):
        super().__init__()
        self._build_ui()
        self.refresh()

    def _build_ui(self):
        root = QVBoxLayout(self)
        root.setContentsMargins(24, 24, 24, 24)
        root.setSpacing(16)

        header = QHBoxLayout()
        title = QLabel("Gym & Fitness")
        title.setObjectName("section_title")
        add_btn = QPushButton("+ Log Workout")
        add_btn.clicked.connect(self._add_workout)
        header.addWidget(title)
        header.addStretch()
        header.addWidget(add_btn)
        root.addLayout(header)

        # Stats
        stats = QHBoxLayout()
        self.card_sessions = self._make_card("Sessions This Week", "0")
        self.card_volume = self._make_card("Total Volume (kg)", "0")
        self.card_streak = self._make_card("Current Streak", "0 days")
        for c in [self.card_sessions, self.card_volume, self.card_streak]:
            stats.addWidget(c)
        root.addLayout(stats)

        splitter = QSplitter(Qt.Orientation.Horizontal)

        # Workout list
        left = QWidget()
        left_layout = QVBoxLayout(left)
        left_layout.setContentsMargins(0, 0, 0, 0)
        left_layout.addWidget(QLabel("Workout History"))
        self.workout_list = QListWidget()
        self.workout_list.currentRowChanged.connect(self._on_workout_selected)
        left_layout.addWidget(self.workout_list)
        del_btn = QPushButton("Delete")
        del_btn.setObjectName("btn_danger")
        del_btn.clicked.connect(self._delete_workout)
        left_layout.addWidget(del_btn)

        # Exercise detail
        right = QWidget()
        right_layout = QVBoxLayout(right)
        right_layout.setContentsMargins(0, 0, 0, 0)
        right_layout.addWidget(QLabel("Exercises"))
        self.exercise_table = QTableWidget()
        self.exercise_table.setColumnCount(5)
        self.exercise_table.setHorizontalHeaderLabels(["Exercise", "Sets", "Reps", "Weight (kg)", "Duration (min)"])
        self.exercise_table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Stretch)
        self.exercise_table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        right_layout.addWidget(self.exercise_table)

        splitter.addWidget(left)
        splitter.addWidget(right)
        splitter.setSizes([300, 500])
        root.addWidget(splitter)

    def _make_card(self, label: str, value: str) -> QFrame:
        card = QFrame()
        card.setProperty("class", "card")
        layout = QVBoxLayout(card)
        val = QLabel(value)
        val.setObjectName("stat_value")
        val.setStyleSheet("font-size: 24px; font-weight: 700; color: #50c8ff;")
        lbl = QLabel(label)
        lbl.setObjectName("stat_label")
        layout.addWidget(val)
        layout.addWidget(lbl)
        card._val = val
        return card

    def refresh(self):
        conn = get_connection()
        workouts = conn.execute(
            "SELECT * FROM workouts ORDER BY date DESC"
        ).fetchall()
        conn.close()

        self.workout_list.clear()
        self._workout_ids = []
        for w in workouts:
            item = QListWidgetItem(f"{w['date']}  —  {w['name']}  [{w['category']}]")
            self.workout_list.addItem(item)
            self._workout_ids.append(w["id"])

        # Stats
        from datetime import date, timedelta
        today = date.today()
        week_start = today - timedelta(days=today.weekday())
        conn = get_connection()
        week_count = conn.execute(
            "SELECT COUNT(*) FROM workouts WHERE date >= ?",
            (week_start.isoformat(),)
        ).fetchone()[0]
        total_vol = conn.execute(
            "SELECT SUM(weight * sets * reps) FROM exercises"
        ).fetchone()[0] or 0
        conn.close()

        self.card_sessions._val.setText(str(week_count))
        self.card_volume._val.setText(f"{total_vol:,.0f}")

    def _on_workout_selected(self, row):
        if row < 0 or row >= len(self._workout_ids):
            return
        wid = self._workout_ids[row]
        conn = get_connection()
        exercises = conn.execute(
            "SELECT * FROM exercises WHERE workout_id = ?", (wid,)
        ).fetchall()
        conn.close()

        self.exercise_table.setRowCount(len(exercises))
        for i, ex in enumerate(exercises):
            self.exercise_table.setItem(i, 0, QTableWidgetItem(ex["name"]))
            self.exercise_table.setItem(i, 1, QTableWidgetItem(str(ex["sets"] or 0)))
            self.exercise_table.setItem(i, 2, QTableWidgetItem(str(ex["reps"] or 0)))
            self.exercise_table.setItem(i, 3, QTableWidgetItem(str(ex["weight"] or 0)))
            self.exercise_table.setItem(i, 4, QTableWidgetItem(str(ex["duration_min"] or 0)))

    def _add_workout(self):
        dlg = WorkoutDialog(self)
        if dlg.exec() == QDialog.DialogCode.Accepted:
            data = dlg.get_data()
            conn = get_connection()
            cur = conn.execute(
                "INSERT INTO workouts (date, name, category, notes) VALUES (?, ?, ?, ?)",
                (data["date"], data["name"], data["category"], data["notes"])
            )
            wid = cur.lastrowid
            for ex in data["exercises"]:
                conn.execute(
                    "INSERT INTO exercises (workout_id, name, sets, reps, weight, duration_min) VALUES (?, ?, ?, ?, ?, ?)",
                    (wid, ex["name"], ex["sets"], ex["reps"], ex["weight"], ex["duration_min"])
                )
            conn.commit()
            conn.close()
            self.refresh()

    def _delete_workout(self):
        row = self.workout_list.currentRow()
        if row < 0:
            return
        confirm = QMessageBox.question(self, "Delete", "Delete this workout and all its exercises?")
        if confirm == QMessageBox.StandardButton.Yes:
            conn = get_connection()
            conn.execute("DELETE FROM workouts WHERE id = ?", (self._workout_ids[row],))
            conn.commit()
            conn.close()
            self.refresh()
