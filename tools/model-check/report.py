"""Bảng kết quả dùng chung cho `check.py` và `faces.py`."""

import json
from collections import defaultdict
from pathlib import Path

import cv2
import numpy as np


def lab(bgr):
    """Ảnh BGR 0–255 sang Lab chuẩn (L 0–100)."""
    return cv2.cvtColor(bgr.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)


class Report:
    def __init__(self):
        self.allow = json.loads((Path(__file__).parent / "allow.json").read_text())
        # Mã model → các lỗi của nó, để viền đỏ trên bảng ảnh.
        self.problems = defaultdict(list)
        self.rows = []

    def check(self, title, limit, findings, total):
        """`findings`: (model liên quan, mô tả). Mã có trong `allow.json` là chỗ cố ý, đã xem bằng mắt."""
        real = [(ids, text) for ids, text in findings if not any(i in self.allow.get(title, {}) for i in ids)]
        for ids, text in real:
            for name in ids:
                self.problems[name].append(text)
        self.rows.append((title, limit, total, len(real), len(findings) - len(real), [text for _, text in real]))

    def write(self, path, extra):
        """In ra màn hình và ghi file nếu có `path`. `extra` là bảng riêng của từng loại kiểm tra."""
        lines = ["| Phép đo | Ngưỡng | Số lượt đo | Không đạt | Cố ý, đã xem |", "| --- | --- | --- | --- | --- |"]
        lines += [f"| {t} | {l} | {n} | {bad} | {ok} |" for t, l, n, bad, ok, _ in self.rows]
        details = [f"- **{t}:** {text}" for t, *_, texts in self.rows for text in texts]
        text = "\n".join(lines + ["", *extra, "", *details]) + "\n"
        print(text)
        if path:
            path.write_text(text, encoding="utf8")
