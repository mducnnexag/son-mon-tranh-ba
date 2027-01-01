"""Đo khuôn mặt từ ảnh `shoot.ts --faces`. Gọi qua `check.py <thư mục> --faces`.

Mỗi ảnh có bốn ô: mặt chính diện, mặt quay nghiêng, mắt và miệng khi không có gì che, rồi khi có tóc, râu, mũ.
Hệ trục mặt: cằm y = 0, đỉnh đầu y = 1, chính giữa x = 0.
"""

import json

import cv2
import numpy as np

from report import lab

# Mọi phép đo làm trên ô ảnh cỡ này.
FACE_PX = 300
# Nửa khung ảnh theo chiều cao đầu, trùng với `FACE_HALF` trong `page.ts`.
HALF = 0.72
# Nền giấy của ảnh chân dung (BGR).
PAPER = (191, 220, 233)

LIMITS = {
    "eye_height": 0.12,  # mắt mở cao ít nhất chừng này đầu
    "split": 12.0,  # hai má lệch sáng quá mức này là mặt bị chia đôi
    "cheek": 55.0,  # độ sáng (L) tối thiểu của má
    "crease": 0.08,  # phần da có vết hằn tối
    "eye_hidden": 0.15,  # phần mắt bị tóc, râu, mũ che
    "mouth_seen": 0.25,  # phần miệng tối thiểu còn thấy
}
# Chênh màu (Lab) để một điểm không còn là da.
NOT_SKIN = 34


def box(x0, x1, y0, y1):
    """Khung theo hệ trục mặt, đổi ra lát cắt của ô ảnh."""
    px = lambda v: int(round((v / HALF + 1) * FACE_PX / 2))
    return slice(px(0.5 - y1), px(0.5 - y0)), slice(px(x0), px(x1))


class Face:
    def __init__(self, folder, info):
        self.id, self.open = info["id"], info["open"]
        image = cv2.imread(str(folder / info["file"]), cv2.IMREAD_UNCHANGED)
        if image is None:
            raise SystemExit(f"không đọc được {info['file']}")
        raw = np.split(image, 4, axis=1)
        small = [cv2.resize(tile.astype(np.float32), (FACE_PX, FACE_PX), interpolation=cv2.INTER_AREA) for tile in raw]
        self.views = [t[..., :3] * t[..., 3:] / 255 + np.array(PAPER) * (1 - t[..., 3:] / 255) for t in small[:2]]
        self.lab = lab(self.views[0])
        # Kênh đỏ là mắt, kênh lục là miệng.
        self.alone, self.covered = [(tile[..., 2] > 127, tile[..., 1] > 127) for tile in raw[2:]]
        self.measure()

    def measure(self):
        light = self.lab[..., 0]
        # Màu (L, a, b) ở giữa từng má.
        cheeks = np.array([np.median(self.lab[box(x - 0.05, x + 0.05, 0.19, 0.30)].reshape(-1, 3), axis=0) for x in (-0.26, 0.26)])
        self.split = float(abs(cheeks[0, 0] - cheeks[1, 0]))
        self.cheek = float(cheeks[:, 0].mean())
        self.warmth = float(np.linalg.norm(cheeks[:, 1:], axis=1).mean())
        # Nét tối mảnh trên trán dưới và hai má, chỗ đáng lẽ chỉ có da.
        lines = cv2.morphologyEx(light, cv2.MORPH_BLACKHAT, np.ones((9, 9), np.uint8))
        zones = [box(-0.2, 0.2, 0.64, 0.73), box(-0.3, -0.11, 0.19, 0.27), box(0.11, 0.3, 0.19, 0.27)]
        self.crease = float(np.mean(np.concatenate([(lines[z] > 3).ravel() for z in zones])))
        self.eye_height = min((self.height(s) for s, seen in zip((-1, 1), self.open) if seen), default=None)
        self.eye_hidden = max((self.hidden(s) for s, seen in zip((-1, 1), self.open) if seen), default=None)
        self.mouth_seen = float(self.covered[1].sum() / max(1, self.alone[1].sum()))

    def height(self, side):
        """Chiều cao phần khác hẳn màu da trong khung mắt, tính theo đầu. Mắt nhạt lẫn vào da thì cũng bị tính là nhỏ."""
        skin = np.median(self.lab[box(-0.16, 0.16, 0.60, 0.66)].reshape(-1, 3), axis=0)
        area = self.lab[box(*sorted((side * 0.31, side * 0.05)), 0.27, 0.56)]
        mark = (np.linalg.norm(area - skin, axis=2) > NOT_SKIN).astype(np.uint8)
        count, _, stats, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(mark, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)), connectivity=8)
        if count < 2:
            return 0.0
        largest = stats[1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])]
        return float(largest[cv2.CC_STAT_HEIGHT] * 2 * HALF / FACE_PX)

    def hidden(self, side):
        half = self.alone[0].shape[1] // 2
        part = slice(0, half) if side < 0 else slice(half, None)
        return float(1 - self.covered[0][:, part].sum() / max(1, self.alone[0][:, part].sum()))


def check_faces(folder, report, path):
    faces = [Face(folder, info) for info in json.loads((folder / "faces.json").read_text())]
    looking = [f for f in faces if f.eye_height is not None]

    def check(title, limit, group, bad, text):
        report.check(title, limit, [([f.id], f"{f.id}: {text(f)}") for f in group if bad(f)], len(group))

    check("Mắt đủ to", f"cao ≥ {LIMITS['eye_height']:.2f} đầu, trừ mắt nhắm", looking, lambda f: f.eye_height < LIMITS["eye_height"], lambda f: f"mắt chỉ cao {f.eye_height:.3f} đầu")
    check("Mắt không bị che", f"che ≤ {LIMITS['eye_hidden']:.0%}", looking, lambda f: f.eye_hidden > LIMITS["eye_hidden"], lambda f: f"mắt bị che {f.eye_hidden:.0%}")
    check("Miệng còn thấy", f"thấy ≥ {LIMITS['mouth_seen']:.0%}", faces, lambda f: f.mouth_seen < LIMITS["mouth_seen"], lambda f: f"miệng chỉ còn thấy {f.mouth_seen:.0%}")
    check("Hai má sáng đều", f"lệch ≤ {LIMITS['split']:.0f}", faces, lambda f: f.split > LIMITS["split"], lambda f: f"hai má lệch sáng {f.split:.1f}")
    check("Da đủ sáng", f"L ≥ {LIMITS['cheek']:.0f}", faces, lambda f: f.cheek < LIMITS["cheek"], lambda f: f"độ sáng má chỉ {f.cheek:.1f}")
    check("Da nhẵn", f"vết hằn ≤ {LIMITS['crease']:.0%}", faces, lambda f: f.crease > LIMITS["crease"], lambda f: f"vết hằn {f.crease:.1%}")

    numbers = ["| Số đo | Giữa | Xấu nhất | Của ai |", "| --- | --- | --- | --- |"]
    for label, group, key, worst, show in (
        ("Cao mắt (theo đầu)", looking, "eye_height", min, "{:.3f}"),
        ("Mắt bị che", looking, "eye_hidden", max, "{:.1%}"),
        ("Miệng còn thấy", faces, "mouth_seen", min, "{:.0%}"),
        ("Lệch sáng hai má", faces, "split", max, "{:.1f}"),
        ("Độ sáng má", faces, "cheek", min, "{:.1f}"),
        ("Độ ấm của da", faces, "warmth", min, "{:.1f}"),
        ("Vết hằn", faces, "crease", max, "{:.1%}"),
    ):
        if group:
            last = worst(group, key=lambda f: getattr(f, key))
            numbers.append(f"| {label} | {show.format(np.median([getattr(f, key) for f in group]))} | {show.format(getattr(last, key))} | {last.id} |")
    report.write(path, numbers)
    sheets(folder, faces, report.problems)


def sheets(folder, faces, problems, across=4, down=5):
    """Bảng ảnh: mỗi người một mặt chính diện, một mặt nghiêng, và cỡ 56 điểm ảnh như trên thẻ. Viền đỏ là có vấn đề."""
    for old in folder.glob("sheet-face-*.png"):
        old.unlink()
    cells = []
    across = min(across, len(faces))
    for face in faces:
        cell = np.full((224, 480, 3), PAPER, np.float32)
        for left, view, size in ((0, 0, 210), (210, 1, 210), (420, 0, 56)):
            cell[14 : 14 + size, left : left + size] = cv2.resize(face.views[view], (size, size), interpolation=cv2.INTER_AREA)
        bad = face.id in problems
        cell = cell.astype(np.uint8)
        cv2.putText(cell, face.id, (6, 12), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (30, 30, 200) if bad else (30, 30, 30), 1, cv2.LINE_AA)
        if bad:
            cv2.rectangle(cell, (1, 1), (478, 222), (30, 30, 200), 2)
        cells.append(cell)
    for page in range(0, len(cells), across * down):
        part = cells[page : page + across * down]
        part += [np.full_like(part[0], 220)] * (-len(part) % across)
        rows = [np.hstack(part[i : i + across]) for i in range(0, len(part), across)]
        cv2.imwrite(str(folder / f"sheet-face-{page // (across * down) + 1}.png"), np.vstack(rows))
