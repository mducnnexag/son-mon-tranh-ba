"""Đo ảnh model 3D bằng OpenCV: python tools/model-check/check.py <thư mục ảnh> [--report file.md]

Ảnh do `shoot.ts` chụp: mỗi model 8 hướng, hàng trên có ánh sáng, hàng dưới tô trắng mặt trước và đỏ mặt sau.
Công cụ chỉ ra chỗ đáng ngờ và vẽ bảng ảnh `sheet-*.png` để người xem lại bằng mắt.
"""

import argparse
import json
import re
import sys
from collections import defaultdict
from itertools import combinations
from pathlib import Path

import cv2
import numpy as np

# Cỡ của một đệ tử trên màn hình điện thoại ở mức nhìn gần.
GAME_PX = 40
# Nền thường gặp trên bản đồ (RGB): cỏ, rừng, đất, đá, giấy.
GROUNDS = {"cỏ": (169, 176, 108), "rừng": (86, 122, 74), "đất": (190, 160, 110), "đá": (179, 167, 143)}

LIMITS = {
    "back_share": 0.004,  # phần bóng nhìn thấy mặt sau
    "float_share": 0.004,  # mảnh rời nhỏ nhất bị tính, theo diện tích bóng
    "same_shape": 0.86,  # hai bóng trùng nhau quá mức này là dễ lẫn
    "sect_color": 12.0,  # khoảng cách màu Lab tối thiểu giữa các phái
    "ground": 12.0,  # khoảng cách màu Lab tối thiểu so với nền
    "growth": 1.25,  # cỡ sau phải to hơn cỡ trước
    "flat": 4.0,  # độ lệch chuẩn độ sáng tối thiểu
}


def lab(bgr):
    """Ảnh BGR 0–255 sang Lab chuẩn (L 0–100)."""
    return cv2.cvtColor(bgr.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)


class Shot:
    def __init__(self, folder, info, size):
        image = cv2.imread(str(folder / info["file"]), cv2.IMREAD_UNCHANGED)
        if image is None:
            raise SystemExit(f"không đọc được {info['file']}")
        self.id = info["id"]
        self.info = info
        self.radius = info.get("radius", 1)
        self.views, self.masks, self.backs = [], [], []
        for column in range(image.shape[1] // size):
            lit = image[:size, column * size : (column + 1) * size]
            faces = image[size:, column * size : (column + 1) * size]
            solid = faces[..., 3] > 127
            self.views.append(lit[..., :3])
            self.masks.append(solid)
            self.backs.append(solid & (faces[..., 1] < 128))

    def back_share(self):
        return max(b.sum() / max(1, m.sum()) for b, m in zip(self.backs, self.masks))

    def floating(self):
        """Phần diện tích của mảnh rời lớn nhất, chỉ tính khi hướng nào cũng thấy nó rời ra."""
        worst = []
        for mask in self.masks:
            # Nối các khe một điểm ảnh do răng cưa trước khi đếm mảnh.
            joined = cv2.morphologyEx(mask.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
            count, _, stats, _ = cv2.connectedComponentsWithStats(joined, connectivity=8)
            areas = sorted((stats[i, cv2.CC_STAT_AREA] for i in range(1, count)), reverse=True)
            worst.append(areas[1] / max(1, mask.sum()) if len(areas) > 1 else 0)
        return min(worst)

    def pixels(self):
        return np.concatenate([lab(v)[m] for v, m in zip(self.views, self.masks)])

    def rim(self):
        """Màu ở viền bóng: đây là chỗ tiếp giáp với nền."""
        kernel = np.ones((3, 3), np.uint8)
        parts = []
        for view, mask in zip(self.views, self.masks):
            inner = cv2.erode(mask.astype(np.uint8), kernel, iterations=4) > 0
            parts.append(lab(view)[mask & ~inner])
        return np.concatenate(parts)

    def small(self, view, scale):
        """Bóng ở cỡ trong game. `scale` giữ nguyên tỷ lệ giữa các vật trong nhóm."""
        side = max(4, round(GAME_PX * scale))
        mask = self.masks[view].astype(np.float32)
        shrunk = cv2.resize(mask, (side, side), interpolation=cv2.INTER_AREA)
        canvas = np.zeros((GAME_PX, GAME_PX), np.float32)
        ys, xs = np.nonzero(shrunk > 0.3)
        if not len(ys):
            return canvas
        crop = shrunk[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1][:GAME_PX, :GAME_PX]
        top, left = GAME_PX - crop.shape[0], (GAME_PX - crop.shape[1]) // 2
        canvas[top : top + crop.shape[0], left : left + crop.shape[1]] = crop
        return canvas


def same_shape(a, b):
    """Hai bóng trùng nhau bao nhiêu (0–1), lấy trung bình các hướng, cho phép lệch ngang vài điểm ảnh."""
    largest = max(a.radius, b.radius)
    scores = []
    for view in range(len(a.masks)):
        one, two = a.small(view, a.radius / largest), b.small(view, b.radius / largest)
        best = 0
        for shift in range(-4, 5):
            moved = np.roll(two, shift, axis=1)
            best = max(best, np.minimum(one, moved).sum() / max(1e-6, np.maximum(one, moved).sum()))
        scores.append(best)
    return float(np.mean(scores))


def color_gap(a, b):
    """Khoảng cách màu giữa hai model: so phân bố màu chứ không chỉ màu trung bình."""
    def clusters(shot):
        data = shot.pixels().astype(np.float32)
        data = data[:: max(1, len(data) // 4000)]
        cv2.setRNGSeed(1)
        _, labels, centers = cv2.kmeans(data, 4, None, (3, 20, 0.5), 2, cv2.KMEANS_PP_CENTERS)
        return centers, np.bincount(labels.ravel(), minlength=4) / len(data)

    (ca, wa), (cb, wb) = clusters(a), clusters(b)
    distance = np.linalg.norm(ca[:, None] - cb[None], axis=2)
    return float(((distance.min(1) * wa).sum() + (distance.min(0) * wb).sum()) / 2)


# Các nhóm phải phân biệt được bằng bóng dáng.
def shape_groups(ids):
    groups = defaultdict(list)
    for name in ids:
        kind, *rest = name.split(":")
        if kind == "troop":
            groups[f"nhánh đệ tử {rest[0]}"].append(name)
        elif kind == "hero" and rest[0] != "bandit":
            groups["hiệp khách"].append(name)
        elif kind == "building":
            groups[f"công trình {rest[1]} cỡ {rest[2]}"].append(name)
        elif kind == "node":
            groups["mỏ"].append(name)
        elif kind == "stronghold":
            groups[f"sơn môn cỡ {rest[1]}"].append(name)
        elif kind == "tree":
            groups["cây"].append(name)
    return {k: v for k, v in groups.items() if len(v) > 1}


SECTS = ("thieu_lam", "hoa_son", "minh_giao")


def color_groups(ids):
    """Cùng một vật của ba phái."""
    groups = defaultdict(list)
    for name in ids:
        for sect in SECTS:
            if sect in name.split(":"):
                groups[name.replace(sect, "*")].append(name)
    return {k: v for k, v in groups.items() if len(v) > 1}


def size_groups(ids):
    groups = defaultdict(list)
    for name in ids:
        match = re.fullmatch(r"(stronghold:.+|building:.+|camp):([123])", name)
        if match:
            groups[match[1]].append(name)
    return {k: sorted(v) for k, v in groups.items() if len(v) > 1}


def sheet(shots, problems, path):
    """Bảng ảnh để xem bằng mắt: cỡ lớn 4 hướng, cỡ trong game, viền đỏ nếu có vấn đề."""
    cell, rows = 150, []
    ground = np.array(GROUNDS["cỏ"][::-1], np.float32)
    for shot in shots:
        tiles = []
        for view in (0, 1, 3, 5):
            mask = cv2.GaussianBlur(shot.masks[view].astype(np.float32), (3, 3), 0)[..., None]
            picture = shot.views[view] * mask + ground * (1 - mask)
            tiles.append(cv2.resize(picture, (cell, cell), interpolation=cv2.INTER_AREA))
        tiny = np.full((cell, cell, 3), ground)
        small = cv2.resize(tiles[1], (GAME_PX, GAME_PX), interpolation=cv2.INTER_AREA)
        tiny[55 : 55 + GAME_PX, 55 : 55 + GAME_PX] = small
        row = np.hstack([*tiles, tiny]).astype(np.uint8).copy()
        bad = shot.id in problems
        cv2.putText(row, shot.id, (6, 14), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (30, 30, 200) if bad else (30, 30, 30), 1, cv2.LINE_AA)
        if bad:
            cv2.rectangle(row, (1, 1), (row.shape[1] - 2, cell - 2), (30, 30, 200), 2)
        rows.append(row)
    while len(rows) % 2:
        rows.append(np.full_like(rows[0], 220))
    half = len(rows) // 2
    cv2.imwrite(str(path), np.hstack([np.vstack(rows[:half]), np.vstack(rows[half:])]))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    meta = json.loads((args.folder / "models.json").read_text())
    shots = {m["id"]: Shot(args.folder, m, meta["size"]) for m in meta["models"]}
    allow = json.loads((Path(__file__).parent / "allow.json").read_text())
    problems = defaultdict(list)
    rows = []

    def check(title, limit, findings, total):
        """`findings`: (model liên quan, mô tả). Mã có trong `allow.json` là chỗ cố ý, đã xem bằng mắt."""
        real = [(ids, text) for ids, text in findings if not any(i in allow.get(title, {}) for i in ids)]
        for ids, text in real:
            for name in ids:
                problems[name].append(text)
        rows.append((title, limit, total, len(real), len(findings) - len(real), [text for _, text in real]))

    back = {k: s.back_share() for k, s in shots.items()}
    check("Mặt lộn ngược", f"≤ {LIMITS['back_share']:.1%} bóng", [([k], f"{k}: {v:.1%} nhìn thấy mặt sau") for k, v in back.items() if v > LIMITS["back_share"]], len(shots))

    floating = {k: s.floating() for k, s in shots.items()}
    check("Mảnh lơ lửng", "không có", [([k], f"{k}: mảnh rời {v:.1%} diện tích") for k, v in floating.items() if v > LIMITS["float_share"]], len(shots))

    found, total = [], 0
    for group, names in shape_groups(shots).items():
        for a, b in combinations(names, 2):
            total += 1
            score = same_shape(shots[a], shots[b])
            if score > LIMITS["same_shape"]:
                found.append(([a, b], f"{a} và {b}: bóng trùng {score:.0%} ({group})"))
    check("Bóng dáng dễ lẫn", f"trùng ≤ {LIMITS['same_shape']:.0%} ở {GAME_PX}px", found, total)

    found, total = [], 0
    for names in color_groups(shots).values():
        for a, b in combinations(names, 2):
            total += 1
            gap = color_gap(shots[a], shots[b])
            if gap < LIMITS["sect_color"]:
                found.append(([a, b], f"{a} và {b}: lệch màu {gap:.0f}"))
    check("Ba phái khác màu", f"lệch Lab ≥ {LIMITS['sect_color']:.0f}", found, total)

    found = []
    for name, shot in shots.items():
        rim = shot.rim()
        for ground, rgb in GROUNDS.items():
            # Cây và núi vốn thuộc về nền, hòa màu là đúng ý.
            if name.split(":")[0] in ("tree", "rock", "peak", "mountain"):
                continue
            back_lab = lab(np.array([[rgb[::-1]]], np.float32))[0, 0]
            gap = float(np.median(np.linalg.norm(rim - back_lab, axis=1)))
            if gap < LIMITS["ground"]:
                found.append(([name], f"{name}: viền chỉ lệch {gap:.0f} so với nền {ground}"))
    check("Chìm vào nền", f"lệch Lab ≥ {LIMITS['ground']:.0f}", found, len(shots) * len(GROUNDS))

    found, total = [], 0
    for names in size_groups(shots).values():
        areas = [np.mean([m.mean() for m in shots[n].masks]) * shots[n].radius ** 2 for n in names]
        for (a, x), (b, y) in zip(zip(names, areas), list(zip(names, areas))[1:]):
            total += 1
            if y / x < LIMITS["growth"]:
                found.append(([b], f"{b}: chỉ to gấp {y / x:.2f} lần {a.split(':')[-1]}"))
    check("Cỡ lớn dần", f"≥ {LIMITS['growth']:.2f} lần", found, total)

    found = []
    for name, shot in shots.items():
        light = shot.pixels()[:, 0]
        if light.std() < LIMITS["flat"]:
            found.append(([name], f"{name}: phẳng lì (độ lệch sáng {light.std():.1f})"))
        elif (light > 97).mean() > 0.25:
            found.append(([name], f"{name}: cháy trắng {(light > 97).mean():.0%}"))
        elif (light < 8).mean() > 0.35:
            found.append(([name], f"{name}: đen kịt {(light < 8).mean():.0%}"))
    check("Sáng tối", "không phẳng, không cháy, không đen", found, len(shots))

    lines = ["| Phép đo | Ngưỡng | Số lượt đo | Không đạt | Cố ý, đã xem |", "| --- | --- | --- | --- | --- |"]
    lines += [f"| {t} | {l} | {n} | {bad} | {ok} |" for t, l, n, bad, ok, _ in rows]
    details = [f"- **{t}:** {text}" for t, *_, texts in rows for text in texts]
    text = "\n".join(lines + ["", *details]) + "\n"
    print(text)
    if args.report:
        args.report.write_text(text, encoding="utf8")

    groups = defaultdict(list)
    for name, shot in shots.items():
        groups["-".join(name.split(":")[:1])].append(shot)
    for kind, members in groups.items():
        for page in range(0, len(members), 16):
            sheet(members[page : page + 16], problems, args.folder / f"sheet-{kind}-{page // 16 + 1}.png")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
