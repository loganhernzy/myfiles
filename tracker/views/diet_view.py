from PyQt6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton,
    QTableWidget, QTableWidgetItem, QDialog, QFormLayout,
    QLineEdit, QComboBox, QDoubleSpinBox, QDateEdit, QTextEdit,
    QHeaderView, QFrame, QProgressBar, QSpinBox, QMessageBox
)
from PyQt6.QtCore import Qt, QDate
from database.local_db import get_connection


class MealDialog(QDialog):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setWindowTitle("Log Meal")
        self.setMinimumWidth(380)
        self._build_ui()

    def _build_ui(self):
        layout = QFormLayout(self)
        layout.setSpacing(12)
        layout.setContentsMargins(20, 20, 20, 20)

        self.date_edit = QDateEdit(QDate.currentDate())
        self.date_edit.setCalendarPopup(True)
        self.meal_type = QComboBox()
        self.meal_type.addItems(["Breakfast", "Lunch", "Dinner", "Snack", "Pre-workout", "Post-workout"])
        self.name = QLineEdit()
        self.name.setPlaceholderText("e.g. Chicken & Rice")
        self.calories = QDoubleSpinBox()
        self.calories.setRange(0, 9999)
        self.calories.setSuffix(" kcal")
        self.protein = QDoubleSpinBox()
        self.protein.setRange(0, 999)
        self.protein.setSuffix(" g")
        self.carbs = QDoubleSpinBox()
        self.carbs.setRange(0, 999)
        self.carbs.setSuffix(" g")
        self.fat = QDoubleSpinBox()
        self.fat.setRange(0, 999)
        self.fat.setSuffix(" g")
        self.notes = QLineEdit()
        self.notes.setPlaceholderText("Optional notes")

        layout.addRow("Date:", self.date_edit)
        layout.addRow("Meal Type:", self.meal_type)
        layout.addRow("Food Name:", self.name)
        layout.addRow("Calories:", self.calories)
        layout.addRow("Protein:", self.protein)
        layout.addRow("Carbs:", self.carbs)
        layout.addRow("Fat:", self.fat)
        layout.addRow("Notes:", self.notes)

        btns = QHBoxLayout()
        save = QPushButton("Log Meal")
        save.clicked.connect(self.accept)
        cancel = QPushButton("Cancel")
        cancel.setObjectName("btn_secondary")
        cancel.clicked.connect(self.reject)
        btns.addWidget(cancel)
        btns.addWidget(save)
        layout.addRow(btns)

    def get_data(self) -> dict:
        return {
            "date": self.date_edit.date().toString("yyyy-MM-dd"),
            "meal_type": self.meal_type.currentText(),
            "name": self.name.text().strip(),
            "calories": self.calories.value(),
            "protein": self.protein.value(),
            "carbs": self.carbs.value(),
            "fat": self.fat.value(),
            "notes": self.notes.text().strip(),
        }


class MacroBar(QFrame):
    def __init__(self, label: str, color: str):
        super().__init__()
        layout = QVBoxLayout(self)
        layout.setSpacing(4)
        top = QHBoxLayout()
        self.lbl = QLabel(label)
        self.lbl.setObjectName("stat_label")
        self.val = QLabel("0 / 0 g")
        top.addWidget(self.lbl)
        top.addStretch()
        top.addWidget(self.val)
        self.bar = QProgressBar()
        self.bar.setRange(0, 100)
        self.bar.setTextVisible(False)
        self.bar.setFixedHeight(8)
        self.bar.setStyleSheet(f"QProgressBar::chunk {{ background-color: {color}; border-radius: 4px; }}")
        layout.addLayout(top)
        layout.addWidget(self.bar)

    def update(self, current: float, target: float):
        self.val.setText(f"{current:.0f} / {target:.0f} g")
        pct = min(int(current / target * 100), 100) if target > 0 else 0
        self.bar.setValue(pct)


class DietView(QWidget):
    CALORIE_GOAL = 2500
    PROTEIN_GOAL = 180
    CARBS_GOAL = 300
    FAT_GOAL = 80

    def __init__(self):
        super().__init__()
        self._build_ui()
        self.refresh()

    def _build_ui(self):
        root = QVBoxLayout(self)
        root.setContentsMargins(24, 24, 24, 24)
        root.setSpacing(16)

        # Header
        header = QHBoxLayout()
        title = QLabel("Diet & Nutrition")
        title.setObjectName("section_title")
        add_btn = QPushButton("+ Log Meal")
        add_btn.clicked.connect(self._add_meal)
        water_btn = QPushButton("+ Water")
        water_btn.setObjectName("btn_secondary")
        water_btn.clicked.connect(self._log_water)
        header.addWidget(title)
        header.addStretch()
        header.addWidget(water_btn)
        header.addWidget(add_btn)
        root.addLayout(header)

        # Today summary card
        today_card = QFrame()
        today_layout = QVBoxLayout(today_card)
        today_layout.setSpacing(12)
        today_lbl = QLabel("Today's Summary")
        today_lbl.setObjectName("stat_label")
        today_layout.addWidget(today_lbl)

        # Calorie row
        cal_row = QHBoxLayout()
        self.cal_consumed = QLabel("0 kcal")
        self.cal_consumed.setStyleSheet("font-size: 28px; font-weight: 700; color: #ff9050;")
        cal_row.addWidget(self.cal_consumed)
        cal_row.addWidget(QLabel("consumed"))
        cal_row.addStretch()
        self.water_lbl = QLabel("💧 0 ml")
        self.water_lbl.setStyleSheet("color: #50c8ff; font-weight: 600;")
        cal_row.addWidget(self.water_lbl)
        today_layout.addLayout(cal_row)

        self.cal_bar = QProgressBar()
        self.cal_bar.setRange(0, 100)
        self.cal_bar.setTextVisible(False)
        self.cal_bar.setFixedHeight(10)
        self.cal_bar.setStyleSheet(
            "QProgressBar::chunk { background-color: #ff9050; border-radius: 5px; }"
        )
        today_layout.addWidget(self.cal_bar)

        macro_row = QHBoxLayout()
        self.protein_bar = MacroBar("Protein", "#7c7cff")
        self.carbs_bar = MacroBar("Carbs", "#50ff90")
        self.fat_bar = MacroBar("Fat", "#ff6060")
        macro_row.addWidget(self.protein_bar)
        macro_row.addWidget(self.carbs_bar)
        macro_row.addWidget(self.fat_bar)
        today_layout.addLayout(macro_row)
        root.addWidget(today_card)

        # Date selector + table
        ctrl = QHBoxLayout()
        self.date_filter = QDateEdit(QDate.currentDate())
        self.date_filter.setCalendarPopup(True)
        self.date_filter.dateChanged.connect(self.refresh)
        ctrl.addWidget(QLabel("Showing:"))
        ctrl.addWidget(self.date_filter)
        ctrl.addStretch()
        root.addLayout(ctrl)

        self.table = QTableWidget()
        self.table.setColumnCount(7)
        self.table.setHorizontalHeaderLabels(["Meal Type", "Food", "Calories", "Protein", "Carbs", "Fat", "Notes"])
        self.table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Stretch)
        self.table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        root.addWidget(self.table)

        btns = QHBoxLayout()
        del_btn = QPushButton("Delete Selected")
        del_btn.setObjectName("btn_danger")
        del_btn.clicked.connect(self._delete_meal)
        btns.addStretch()
        btns.addWidget(del_btn)
        root.addLayout(btns)

    def refresh(self):
        from datetime import date as dt
        today = dt.today().isoformat()
        selected = self.date_filter.date().toString("yyyy-MM-dd")

        conn = get_connection()
        today_meals = conn.execute(
            "SELECT * FROM meals WHERE date = ?", (today,)
        ).fetchall()
        selected_meals = conn.execute(
            "SELECT * FROM meals WHERE date = ? ORDER BY created_at", (selected,)
        ).fetchall()
        water = conn.execute(
            "SELECT SUM(amount_ml) FROM water_log WHERE date = ?", (today,)
        ).fetchone()[0] or 0
        conn.close()

        # Update today summary
        total_cal = sum(m["calories"] or 0 for m in today_meals)
        total_p = sum(m["protein"] or 0 for m in today_meals)
        total_c = sum(m["carbs"] or 0 for m in today_meals)
        total_f = sum(m["fat"] or 0 for m in today_meals)

        self.cal_consumed.setText(f"{total_cal:.0f} kcal")
        self.cal_bar.setValue(min(int(total_cal / self.CALORIE_GOAL * 100), 100))
        self.water_lbl.setText(f"Water: {water} ml")
        self.protein_bar.update(total_p, self.PROTEIN_GOAL)
        self.carbs_bar.update(total_c, self.CARBS_GOAL)
        self.fat_bar.update(total_f, self.FAT_GOAL)

        # Table
        self.table.setRowCount(len(selected_meals))
        self._meal_ids = []
        for i, m in enumerate(selected_meals):
            self._meal_ids.append(m["id"])
            for j, v in enumerate([
                m["meal_type"], m["name"],
                f"{m['calories']:.0f}", f"{m['protein']:.1f}g",
                f"{m['carbs']:.1f}g", f"{m['fat']:.1f}g",
                m["notes"] or ""
            ]):
                self.table.setItem(i, j, QTableWidgetItem(v))

    def _add_meal(self):
        dlg = MealDialog(self)
        if dlg.exec() == QDialog.DialogCode.Accepted:
            data = dlg.get_data()
            conn = get_connection()
            conn.execute(
                """INSERT INTO meals (date, meal_type, name, calories, protein, carbs, fat, notes)
                   VALUES (:date, :meal_type, :name, :calories, :protein, :carbs, :fat, :notes)""",
                data
            )
            conn.commit()
            conn.close()
            self.refresh()

    def _log_water(self):
        from PyQt6.QtWidgets import QInputDialog
        amount, ok = QInputDialog.getInt(self, "Log Water", "Amount (ml):", 250, 0, 5000, 50)
        if ok and amount > 0:
            from datetime import date
            conn = get_connection()
            conn.execute(
                "INSERT INTO water_log (date, amount_ml) VALUES (?, ?)",
                (date.today().isoformat(), amount)
            )
            conn.commit()
            conn.close()
            self.refresh()

    def _delete_meal(self):
        row = self.table.currentRow()
        if row < 0 or row >= len(self._meal_ids):
            return
        confirm = QMessageBox.question(self, "Delete", "Delete this meal entry?")
        if confirm == QMessageBox.StandardButton.Yes:
            conn = get_connection()
            conn.execute("DELETE FROM meals WHERE id = ?", (self._meal_ids[row],))
            conn.commit()
            conn.close()
            self.refresh()
