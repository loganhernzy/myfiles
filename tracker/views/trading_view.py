from PyQt6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton,
    QTableWidget, QTableWidgetItem, QDialog, QFormLayout,
    QLineEdit, QComboBox, QDoubleSpinBox, QDateEdit, QTextEdit,
    QHeaderView, QFrame, QMessageBox
)
from PyQt6.QtCore import Qt, QDate
from PyQt6.QtGui import QColor
from database.local_db import get_connection
from datetime import date


class StatCard(QFrame):
    def __init__(self, label: str, value: str, color: str = "#7c7cff"):
        super().__init__()
        self.setProperty("class", "card")
        layout = QVBoxLayout(self)
        layout.setSpacing(4)
        val = QLabel(value)
        val.setObjectName("stat_value")
        val.setStyleSheet(f"color: {color}; font-size: 24px; font-weight: 700;")
        lbl = QLabel(label)
        lbl.setObjectName("stat_label")
        layout.addWidget(val)
        layout.addWidget(lbl)
        self.value_label = val

    def update_value(self, value: str):
        self.value_label.setText(value)


class TradeDialog(QDialog):
    def __init__(self, parent=None, trade=None):
        super().__init__(parent)
        self.trade = trade
        self.setWindowTitle("Add Trade" if not trade else "Edit Trade")
        self.setMinimumWidth(420)
        self._build_ui()
        if trade:
            self._populate(trade)

    def _build_ui(self):
        layout = QFormLayout(self)
        layout.setSpacing(12)
        layout.setContentsMargins(20, 20, 20, 20)

        self.date_edit = QDateEdit(QDate.currentDate())
        self.date_edit.setCalendarPopup(True)
        self.symbol = QLineEdit()
        self.symbol.setPlaceholderText("e.g. AAPL, BTC/USD")
        self.direction = QComboBox()
        self.direction.addItems(["Long", "Short"])
        self.entry = QDoubleSpinBox()
        self.entry.setRange(0, 9999999)
        self.entry.setDecimals(4)
        self.exit = QDoubleSpinBox()
        self.exit.setRange(0, 9999999)
        self.exit.setDecimals(4)
        self.qty = QDoubleSpinBox()
        self.qty.setRange(0.0001, 9999999)
        self.qty.setDecimals(4)
        self.strategy = QLineEdit()
        self.strategy.setPlaceholderText("e.g. Breakout, Swing")
        self.status = QComboBox()
        self.status.addItems(["open", "closed"])
        self.notes = QTextEdit()
        self.notes.setMaximumHeight(80)

        layout.addRow("Date:", self.date_edit)
        layout.addRow("Symbol:", self.symbol)
        layout.addRow("Direction:", self.direction)
        layout.addRow("Entry Price:", self.entry)
        layout.addRow("Exit Price:", self.exit)
        layout.addRow("Quantity:", self.qty)
        layout.addRow("Strategy:", self.strategy)
        layout.addRow("Status:", self.status)
        layout.addRow("Notes:", self.notes)

        btns = QHBoxLayout()
        save = QPushButton("Save Trade")
        save.clicked.connect(self.accept)
        cancel = QPushButton("Cancel")
        cancel.setObjectName("btn_secondary")
        cancel.clicked.connect(self.reject)
        btns.addWidget(cancel)
        btns.addWidget(save)
        layout.addRow(btns)

    def _populate(self, t):
        self.date_edit.setDate(QDate.fromString(t["date"], "yyyy-MM-dd"))
        self.symbol.setText(t["symbol"])
        self.direction.setCurrentText(t["direction"])
        self.entry.setValue(t["entry_price"])
        self.exit.setValue(t["exit_price"] or 0)
        self.qty.setValue(t["quantity"])
        self.strategy.setText(t["strategy"] or "")
        self.status.setCurrentText(t["status"])
        self.notes.setPlainText(t["notes"] or "")

    def get_data(self) -> dict:
        entry = self.entry.value()
        exit_p = self.exit.value()
        qty = self.qty.value()
        direction = self.direction.currentText()
        pnl = None
        if exit_p > 0:
            if direction == "Long":
                pnl = (exit_p - entry) * qty
            else:
                pnl = (entry - exit_p) * qty
        return {
            "date": self.date_edit.date().toString("yyyy-MM-dd"),
            "symbol": self.symbol.text().strip().upper(),
            "direction": direction,
            "entry_price": entry,
            "exit_price": exit_p if exit_p > 0 else None,
            "quantity": qty,
            "pnl": pnl,
            "strategy": self.strategy.text().strip(),
            "status": self.status.currentText(),
            "notes": self.notes.toPlainText().strip(),
        }


class TradingView(QWidget):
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
        title = QLabel("Trading Journal")
        title.setObjectName("section_title")
        add_btn = QPushButton("+ Add Trade")
        add_btn.clicked.connect(self._add_trade)
        header.addWidget(title)
        header.addStretch()
        header.addWidget(add_btn)
        root.addLayout(header)

        # Stats row
        stats_row = QHBoxLayout()
        self.card_total = StatCard("Total P&L", "$0.00")
        self.card_trades = StatCard("Total Trades", "0", "#50c8ff")
        self.card_winrate = StatCard("Win Rate", "0%", "#50ff90")
        self.card_best = StatCard("Best Trade", "$0.00", "#50ff90")
        for card in [self.card_total, self.card_trades, self.card_winrate, self.card_best]:
            stats_row.addWidget(card)
        root.addLayout(stats_row)

        # Table
        self.table = QTableWidget()
        self.table.setColumnCount(9)
        self.table.setHorizontalHeaderLabels([
            "Date", "Symbol", "Direction", "Entry", "Exit", "Qty", "P&L", "Strategy", "Status"
        ])
        self.table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Stretch)
        self.table.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows)
        self.table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        self.table.setAlternatingRowColors(True)
        self.table.doubleClicked.connect(self._edit_trade)
        root.addWidget(self.table)

        # Bottom buttons
        btn_row = QHBoxLayout()
        del_btn = QPushButton("Delete Selected")
        del_btn.setObjectName("btn_danger")
        del_btn.clicked.connect(self._delete_trade)
        btn_row.addStretch()
        btn_row.addWidget(del_btn)
        root.addLayout(btn_row)

    def refresh(self):
        conn = get_connection()
        trades = conn.execute(
            "SELECT * FROM trades ORDER BY date DESC"
        ).fetchall()
        conn.close()

        self.table.setRowCount(len(trades))
        total_pnl = 0
        wins = 0
        best = 0
        closed = 0

        for i, t in enumerate(trades):
            pnl = t["pnl"] or 0
            if t["status"] == "closed":
                total_pnl += pnl
                closed += 1
                if pnl > 0:
                    wins += 1
                best = max(best, pnl)

            vals = [
                t["date"], t["symbol"], t["direction"],
                f"{t['entry_price']:.4f}",
                f"{t['exit_price']:.4f}" if t["exit_price"] else "-",
                f"{t['quantity']:.4f}",
                f"${pnl:+.2f}" if t["status"] == "closed" else "-",
                t["strategy"] or "-",
                t["status"]
            ]
            for j, v in enumerate(vals):
                item = QTableWidgetItem(v)
                item.setData(Qt.ItemDataRole.UserRole, t["id"])
                if j == 6 and t["status"] == "closed":
                    item.setForeground(QColor("#50ff90" if pnl >= 0 else "#ff6060"))
                self.table.setItem(i, j, item)

        win_rate = (wins / closed * 100) if closed > 0 else 0
        color = "#50ff90" if total_pnl >= 0 else "#ff6060"
        self.card_total.update_value(f"${total_pnl:+,.2f}")
        self.card_total.value_label.setStyleSheet(f"color: {color}; font-size: 24px; font-weight: 700;")
        self.card_trades.update_value(str(len(trades)))
        self.card_winrate.update_value(f"{win_rate:.1f}%")
        self.card_best.update_value(f"${best:+,.2f}")

    def _add_trade(self):
        dlg = TradeDialog(self)
        if dlg.exec() == QDialog.DialogCode.Accepted:
            data = dlg.get_data()
            conn = get_connection()
            conn.execute(
                """INSERT INTO trades (date, symbol, direction, entry_price, exit_price,
                   quantity, pnl, strategy, notes, status) VALUES
                   (:date, :symbol, :direction, :entry_price, :exit_price,
                   :quantity, :pnl, :strategy, :notes, :status)""",
                data
            )
            conn.commit()
            conn.close()
            self.refresh()

    def _edit_trade(self):
        row = self.table.currentRow()
        if row < 0:
            return
        trade_id = self.table.item(row, 0).data(Qt.ItemDataRole.UserRole)
        conn = get_connection()
        trade = conn.execute("SELECT * FROM trades WHERE id = ?", (trade_id,)).fetchone()
        conn.close()
        dlg = TradeDialog(self, trade)
        if dlg.exec() == QDialog.DialogCode.Accepted:
            data = dlg.get_data()
            data["id"] = trade_id
            conn = get_connection()
            conn.execute(
                """UPDATE trades SET date=:date, symbol=:symbol, direction=:direction,
                   entry_price=:entry_price, exit_price=:exit_price, quantity=:quantity,
                   pnl=:pnl, strategy=:strategy, notes=:notes, status=:status, synced=0
                   WHERE id=:id""",
                data
            )
            conn.commit()
            conn.close()
            self.refresh()

    def _delete_trade(self):
        row = self.table.currentRow()
        if row < 0:
            return
        trade_id = self.table.item(row, 0).data(Qt.ItemDataRole.UserRole)
        confirm = QMessageBox.question(self, "Delete Trade", "Delete this trade?")
        if confirm == QMessageBox.StandardButton.Yes:
            conn = get_connection()
            conn.execute("DELETE FROM trades WHERE id = ?", (trade_id,))
            conn.commit()
            conn.close()
            self.refresh()
