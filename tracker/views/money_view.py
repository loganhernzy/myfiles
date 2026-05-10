from PyQt6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton,
    QTableWidget, QTableWidgetItem, QDialog, QFormLayout,
    QLineEdit, QComboBox, QDoubleSpinBox, QDateEdit,
    QHeaderView, QFrame, QProgressBar, QMessageBox, QTabWidget
)
from PyQt6.QtCore import Qt, QDate
from PyQt6.QtGui import QColor
from database.local_db import get_connection
from datetime import date


EXPENSE_CATEGORIES = [
    "Food", "Rent", "Utilities", "Transport", "Health", "Gym",
    "Entertainment", "Clothing", "Education", "Subscriptions",
    "Trading", "Investment", "Savings", "Other"
]
INCOME_CATEGORIES = [
    "Salary", "Trading P&L", "Freelance", "Investment Returns",
    "Side Business", "Gift", "Other"
]


class TransactionDialog(QDialog):
    def __init__(self, parent=None, tx_type: str = "expense"):
        super().__init__(parent)
        self.tx_type = tx_type
        self.setWindowTitle(f"Add {tx_type.title()}")
        self.setMinimumWidth(380)
        self._build_ui()

    def _build_ui(self):
        layout = QFormLayout(self)
        layout.setSpacing(12)
        layout.setContentsMargins(20, 20, 20, 20)

        self.date_edit = QDateEdit(QDate.currentDate())
        self.date_edit.setCalendarPopup(True)
        self.type_combo = QComboBox()
        self.type_combo.addItems(["expense", "income"])
        self.type_combo.setCurrentText(self.tx_type)
        self.type_combo.currentTextChanged.connect(self._update_categories)
        self.category = QComboBox()
        self.amount = QDoubleSpinBox()
        self.amount.setRange(0.01, 9999999)
        self.amount.setDecimals(2)
        self.amount.setPrefix("$ ")
        self.description = QLineEdit()
        self.description.setPlaceholderText("What was this for?")
        self.account = QComboBox()
        self.account.addItems(["Main", "Savings", "Trading Account", "Cash", "Credit Card"])

        self._update_categories(self.tx_type)

        layout.addRow("Date:", self.date_edit)
        layout.addRow("Type:", self.type_combo)
        layout.addRow("Category:", self.category)
        layout.addRow("Amount:", self.amount)
        layout.addRow("Description:", self.description)
        layout.addRow("Account:", self.account)

        btns = QHBoxLayout()
        save = QPushButton("Save")
        save.clicked.connect(self.accept)
        cancel = QPushButton("Cancel")
        cancel.setObjectName("btn_secondary")
        cancel.clicked.connect(self.reject)
        btns.addWidget(cancel)
        btns.addWidget(save)
        layout.addRow(btns)

    def _update_categories(self, tx_type: str):
        self.category.clear()
        if tx_type == "income":
            self.category.addItems(INCOME_CATEGORIES)
        else:
            self.category.addItems(EXPENSE_CATEGORIES)

    def get_data(self) -> dict:
        return {
            "date": self.date_edit.date().toString("yyyy-MM-dd"),
            "type": self.type_combo.currentText(),
            "category": self.category.currentText(),
            "amount": self.amount.value(),
            "description": self.description.text().strip(),
            "account": self.account.currentText(),
        }


class BudgetBar(QFrame):
    def __init__(self, category: str, allocated: float, spent: float):
        super().__init__()
        layout = QVBoxLayout(self)
        layout.setSpacing(4)
        layout.setContentsMargins(12, 10, 12, 10)

        top = QHBoxLayout()
        cat_lbl = QLabel(category)
        cat_lbl.setStyleSheet("font-weight: 600;")
        remaining = allocated - spent
        rem_color = "#50ff90" if remaining >= 0 else "#ff6060"
        rem_lbl = QLabel(f"${remaining:+.0f}")
        rem_lbl.setStyleSheet(f"color: {rem_color}; font-weight: 700;")
        top.addWidget(cat_lbl)
        top.addStretch()
        top.addWidget(rem_lbl)
        layout.addLayout(top)

        bar = QProgressBar()
        bar.setRange(0, 100)
        pct = min(int(spent / allocated * 100), 100) if allocated > 0 else 0
        bar.setValue(pct)
        bar.setFixedHeight(8)
        bar.setTextVisible(False)
        color = "#50ff90" if pct < 80 else ("#ff9050" if pct < 100 else "#ff6060")
        bar.setStyleSheet(f"QProgressBar::chunk {{ background-color: {color}; border-radius: 4px; }}")
        layout.addWidget(bar)

        detail = QLabel(f"${spent:.0f} of ${allocated:.0f} ({pct}%)")
        detail.setStyleSheet("color: #606080; font-size: 11px;")
        layout.addWidget(detail)


class MoneyView(QWidget):
    def __init__(self):
        super().__init__()
        self._build_ui()
        self.refresh()

    def _build_ui(self):
        root = QVBoxLayout(self)
        root.setContentsMargins(24, 24, 24, 24)
        root.setSpacing(16)

        header = QHBoxLayout()
        title = QLabel("Money Management")
        title.setObjectName("section_title")
        add_exp = QPushButton("+ Expense")
        add_exp.setObjectName("btn_danger")
        add_exp.clicked.connect(lambda: self._add_transaction("expense"))
        add_inc = QPushButton("+ Income")
        add_inc.setObjectName("btn_success")
        add_inc.clicked.connect(lambda: self._add_transaction("income"))
        header.addWidget(title)
        header.addStretch()
        header.addWidget(add_inc)
        header.addWidget(add_exp)
        root.addLayout(header)

        # Summary cards
        cards_row = QHBoxLayout()
        self.card_balance = self._stat_card("Net Balance", "$0", "#7c7cff")
        self.card_income = self._stat_card("This Month Income", "$0", "#50ff90")
        self.card_expenses = self._stat_card("This Month Expenses", "$0", "#ff6060")
        self.card_savings = self._stat_card("Savings Rate", "0%", "#50c8ff")
        for c in [self.card_balance, self.card_income, self.card_expenses, self.card_savings]:
            cards_row.addWidget(c)
        root.addLayout(cards_row)

        # Tab: Transactions / Budget
        tabs = QTabWidget()

        # Transactions tab
        tx_tab = QWidget()
        tx_layout = QVBoxLayout(tx_tab)

        filter_row = QHBoxLayout()
        self.month_filter = QComboBox()
        self.month_filter.addItems([
            QDate(2025, m, 1).toString("MMMM yyyy") for m in range(1, 13)
        ] + [
            QDate(2026, m, 1).toString("MMMM yyyy") for m in range(1, 13)
        ])
        current_month = QDate.currentDate().toString("MMMM yyyy")
        if current_month in [self.month_filter.itemText(i) for i in range(self.month_filter.count())]:
            self.month_filter.setCurrentText(current_month)
        self.month_filter.currentIndexChanged.connect(self.refresh)
        filter_row.addWidget(QLabel("Month:"))
        filter_row.addWidget(self.month_filter)
        filter_row.addStretch()
        tx_layout.addLayout(filter_row)

        self.tx_table = QTableWidget()
        self.tx_table.setColumnCount(6)
        self.tx_table.setHorizontalHeaderLabels(["Date", "Type", "Category", "Amount", "Description", "Account"])
        self.tx_table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Stretch)
        self.tx_table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        tx_layout.addWidget(self.tx_table)

        del_btn = QPushButton("Delete Selected")
        del_btn.setObjectName("btn_danger")
        del_btn.clicked.connect(self._delete_tx)
        tx_layout.addWidget(del_btn, alignment=Qt.AlignmentFlag.AlignRight)
        tabs.addTab(tx_tab, "Transactions")

        # Budget tab
        budget_tab = QWidget()
        self.budget_layout = QVBoxLayout(budget_tab)
        self.budget_layout.setAlignment(Qt.AlignmentFlag.AlignTop)
        self.budget_layout.setSpacing(8)
        budget_ctrl = QHBoxLayout()
        set_budget_btn = QPushButton("Set Budget")
        set_budget_btn.clicked.connect(self._set_budget)
        budget_ctrl.addStretch()
        budget_ctrl.addWidget(set_budget_btn)
        self.budget_layout.addLayout(budget_ctrl)
        tabs.addTab(budget_tab, "Budget")

        root.addWidget(tabs)

    def _stat_card(self, label: str, value: str, color: str) -> QFrame:
        card = QFrame()
        layout = QVBoxLayout(card)
        layout.setSpacing(4)
        val = QLabel(value)
        val.setStyleSheet(f"font-size: 22px; font-weight: 700; color: {color};")
        lbl = QLabel(label)
        lbl.setObjectName("stat_label")
        layout.addWidget(val)
        layout.addWidget(lbl)
        card._val = val
        card._color = color
        return card

    def _get_month_range(self) -> tuple[str, str]:
        text = self.month_filter.currentText()
        d = QDate.fromString(text, "MMMM yyyy")
        start = d.toString("yyyy-MM-dd")
        end = d.addMonths(1).addDays(-1).toString("yyyy-MM-dd")
        return start, end

    def refresh(self):
        start, end = self._get_month_range()
        conn = get_connection()

        txs = conn.execute(
            "SELECT * FROM transactions WHERE date BETWEEN ? AND ? ORDER BY date DESC",
            (start, end)
        ).fetchall()

        total_income = conn.execute(
            "SELECT SUM(amount) FROM transactions WHERE type = 'income' AND date BETWEEN ? AND ?",
            (start, end)
        ).fetchone()[0] or 0
        total_exp = conn.execute(
            "SELECT SUM(amount) FROM transactions WHERE type = 'expense' AND date BETWEEN ? AND ?",
            (start, end)
        ).fetchone()[0] or 0
        balance = total_income - total_exp
        savings_rate = (balance / total_income * 100) if total_income > 0 else 0

        self.card_balance._val.setText(f"${balance:+,.2f}")
        self.card_balance._val.setStyleSheet(
            f"font-size: 22px; font-weight: 700; color: {'#50ff90' if balance >= 0 else '#ff6060'};"
        )
        self.card_income._val.setText(f"${total_income:,.2f}")
        self.card_expenses._val.setText(f"${total_exp:,.2f}")
        self.card_savings._val.setText(f"{savings_rate:.1f}%")

        # Transactions table
        self.tx_table.setRowCount(len(txs))
        self._tx_ids = []
        for i, tx in enumerate(txs):
            self._tx_ids.append(tx["id"])
            is_income = tx["type"] == "income"
            amount_str = f"+${tx['amount']:,.2f}" if is_income else f"-${tx['amount']:,.2f}"
            for j, v in enumerate([
                tx["date"], tx["type"].title(), tx["category"],
                amount_str, tx["description"] or "", tx["account"]
            ]):
                item = QTableWidgetItem(v)
                if j == 3:
                    item.setForeground(QColor("#50ff90" if is_income else "#ff6060"))
                self.tx_table.setItem(i, j, item)

        # Budget bars
        while self.budget_layout.count() > 1:
            item = self.budget_layout.takeAt(1)
            if item.widget():
                item.widget().deleteLater()

        month_key = QDate.fromString(self.month_filter.currentText(), "MMMM yyyy").toString("yyyy-MM")
        budgets = conn.execute(
            "SELECT * FROM budgets WHERE month = ?", (month_key,)
        ).fetchall()
        for b in budgets:
            spent = conn.execute(
                "SELECT SUM(amount) FROM transactions WHERE category = ? AND date BETWEEN ? AND ? AND type = 'expense'",
                (b["category"], start, end)
            ).fetchone()[0] or 0
            bar = BudgetBar(b["category"], b["allocated"], spent)
            self.budget_layout.addWidget(bar)

        conn.close()

    def _add_transaction(self, tx_type: str):
        dlg = TransactionDialog(self, tx_type)
        if dlg.exec() == QDialog.DialogCode.Accepted:
            data = dlg.get_data()
            conn = get_connection()
            conn.execute(
                """INSERT INTO transactions (date, type, category, amount, description, account)
                   VALUES (:date, :type, :category, :amount, :description, :account)""",
                data
            )
            conn.commit()
            conn.close()
            self.refresh()

    def _set_budget(self):
        from PyQt6.QtWidgets import QInputDialog
        cat, ok = QInputDialog.getItem(self, "Budget Category", "Category:", EXPENSE_CATEGORIES, editable=False)
        if not ok:
            return
        amount, ok2 = QInputDialog.getDouble(self, "Budget Amount", f"Monthly budget for {cat} ($):", 0, 0, 999999, 2)
        if ok2:
            month_key = QDate.fromString(self.month_filter.currentText(), "MMMM yyyy").toString("yyyy-MM")
            conn = get_connection()
            conn.execute(
                "INSERT INTO budgets (month, category, allocated) VALUES (?, ?, ?) ON CONFLICT(month, category) DO UPDATE SET allocated = ?",
                (month_key, cat, amount, amount)
            )
            conn.commit()
            conn.close()
            self.refresh()

    def _delete_tx(self):
        row = self.tx_table.currentRow()
        if row < 0 or row >= len(self._tx_ids):
            return
        confirm = QMessageBox.question(self, "Delete", "Delete this transaction?")
        if confirm == QMessageBox.StandardButton.Yes:
            conn = get_connection()
            conn.execute("DELETE FROM transactions WHERE id = ?", (self._tx_ids[row],))
            conn.commit()
            conn.close()
            self.refresh()
