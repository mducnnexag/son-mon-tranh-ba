"""Đo ảnh model 3D bằng OpenCV: python tools/model-check/check.py <thư mục ảnh> [--report file.md] [--faces]

Ảnh do `shoot.ts` chụp: mỗi model 8 hướng, hàng trên có ánh sáng, hàng dưới tô trắng mặt trước và đỏ mặt sau.
Nhóm có hai mức chi tiết thì có thêm ảnh bản xa, chụp cùng khung với bản gần.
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

from faces import check_faces
from report import Report, lab

# Mọi phép đo đưa về ô ảnh cỡ này, nên chụp to hơn để xem cho rõ cũng không đổi kết quả.
MEASURE_PX = 160
# Cỡ của một đệ tử trên màn hình điện thoại ở mức nhìn gần.
GAME_PX = 40
# Nền thường gặp trên bản đồ (RGB): cỏ, rừng, đất, đá, giấy.
GROUNDS = {"cỏ": (169, 176, 108), "rừng": (86, 122, 74), "đất": (190, 160, 110), "đá": (179, 167, 143)}

LIMITS = {
    "back_share": 0.004,  # phần bóng nhìn thấy mặt sau
    "float_share": 0.004,  # mảnh rời nhỏ nhất bị tính, theo diện tích bóng
    "same_shape": 0.86,  # hai bóng trùng nhau quá mức này là dễ lẫn
    "sect_color": 12.0,  # hai phái có màu lệch nhau chừng này (Lab) là phân biệt được
    "sect_shape": 0.75,  # màu gần nhau thì bóng chỉ được trùng chừng này
    "far_shape": 0.90,  # bóng bản xa phải trùng bóng bản gần ít nhất chừng này
    "ground": 12.0,  # khoảng cách màu Lab tối thiểu so với nền
    "growth": 1.25,  # cỡ sau phải to hơn cỡ trước
    "flat": 4.0,  # độ lệch chuẩn độ sáng tối thiểu
}


class Shot:
    def __init__(self, folder, info, size):
        image = cv2.imread(str(folder / info["file"]), cv2.IMREAD_UNCHANGED)
        if image is None:
            raise SystemExit(f"không đọc được {info['file']}")
        self.id = info["id"]
        self.far = info.get("lod") == "far"
        self.name = f"{self.id} (bản xa)" if self.far else self.id
        self.info = info
        self.radius = info.get("radius", 1)
        # Ảnh chân dung, chỉ hiệp khách mới có.
        face = folder / info["file"].replace(".png", ".portrait.png")
        self.portrait = cv2.imread(str(face), cv2.IMREAD_UNCHANGED) if face.exists() else None
        self.views, self.masks, self.backs = [], [], []
        # Ảnh nguyên cỡ để vẽ bảng ảnh.
        self.large = []
        self._small, self._clusters = {}, None
        for column in range(image.shape[1] // size):
            lit = image[:size, column * size : (column + 1) * size]
            faces = image[size:, column * size : (column + 1) * size]
            solid = faces[..., 3] > 127
            back = solid & (faces[..., 1] < 128)
            self.large.append((lit[..., :3], solid))
            if size != MEASURE_PX:
                shrink = lambda plane: cv2.resize(plane.astype(np.float32), (MEASURE_PX, MEASURE_PX), interpolation=cv2.INTER_AREA)
                weight = np.maximum(shrink(solid), 1e-6)[..., None]
                lit = shrink(lit[..., :3] * solid[..., None]) / weight
                # Giữ tỷ lệ phủ của mặt sau, nếu không khe mảnh sẽ biến mất khi chụp cỡ lớn.
                solid, back = shrink(solid) > 0.5, shrink(back)
            self.views.append(lit[..., :3])
            self.masks.append(solid)
            self.backs.append(back)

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
        if (view, side) not in self._small:
            self._small[view, side] = self._shrink(view, side)
        return self._small[view, side]

    def _shrink(self, view, side):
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

    def clusters(self):
        """Bốn cụm màu chính (Lab) và tỷ lệ của từng cụm."""
        if self._clusters is None:
            data = self.pixels().astype(np.float32)
            data = data[:: max(1, len(data) // 4000)]
            cv2.setRNGSeed(1)
            _, labels, centers = cv2.kmeans(data, 4, None, (3, 20, 0.5), 2, cv2.KMEANS_PP_CENTERS)
            self._clusters = centers, np.bincount(labels.ravel(), minlength=4) / len(data)
        return self._clusters


def same_shape(a, b):
    """Hai bóng trùng nhau bao nhiêu (0–1), lấy trung bình các hướng, cho phép lệch ngang vài điểm ảnh."""
    largest = max(a.radius, b.radius)
    scores = []
    for view in range(len(a.masks)):
        one, two = a.small(view, a.radius / largest), b.small(view, b.radius / largest)
        scores.append(max(overlap(one, np.roll(two, shift, axis=1)) for shift in range(-4, 5)))
    return float(np.mean(scores))


def overlap(one, two):
    """Phần chung trên phần gộp của hai bóng."""
    return np.minimum(one, two).sum() / max(1e-6, np.maximum(one, two).sum())


def far_match(near, far):
    """Bóng bản xa trùng bóng bản gần bao nhiêu và ở cột ảnh nào, lấy hướng tệ nhất. Cùng khung nên so thẳng, không dời."""
    shrink = lambda mask: cv2.resize(mask.astype(np.float32), (GAME_PX, GAME_PX), interpolation=cv2.INTER_AREA)
    return min((float(overlap(shrink(a), shrink(b))), view) for view, (a, b) in enumerate(zip(near.masks, far.masks)))


def color_gap(a, b):
    """Khoảng cách màu giữa hai model: so phân bố màu chứ không chỉ màu trung bình."""
    (ca, wa), (cb, wb) = a.clusters(), b.clusters()
    distance = np.linalg.norm(ca[:, None] - cb[None], axis=2)
    return float(((distance.min(1) * wa).sum() + (distance.min(0) * wb).sum()) / 2)


# Các nhóm phải phân biệt được bằng bóng dáng.
def shape_groups(ids):
    groups = defaultdict(list)
    for name in ids:
        kind, *rest = name.split(":")
        if kind == "troop":
            groups[f"nhánh đệ tử {rest[0]}"].append(name)
        elif kind == "hero":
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


SECTS = ("thieu_lam", "vo_dang", "nga_mi", "hoa_son", "cai_bang", "duong_mon", "minh_giao", "mac_gia")


def sect_groups(ids):
    """Cùng một vật của các phái. Nền núi chung một khuôn để đặt công trình và mỗi lúc chỉ thấy một ngọn, nên không so."""
    groups = defaultdict(list)
    for name in ids:
        if name.startswith("mountain:"):
            continue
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


def sheet(shots, fars, problems, cell, path):
    """
    Bảng ảnh để xem bằng mắt: chân dung, 4 hướng cỡ lớn, bản xa, rồi cỡ trong game kèm bóng đen (hàng dưới là bản xa,
    dưới nữa là chân dung cỡ nhỏ nhất). Viền đỏ là có vấn đề.
    """
    rows = []
    ground = np.array(GROUNDS["cỏ"][::-1], np.float32)
    wide = any(shot.id in fars for shot in shots)

    def tile(shot, view, ink=None):
        picture, solid = shot.large[view]
        mask = cv2.GaussianBlur(solid.astype(np.float32), (3, 3), 0)[..., None]
        picture = picture if ink is None else np.full_like(picture, ink)
        return cv2.resize(picture * mask + ground * (1 - mask), (cell, cell), interpolation=cv2.INTER_AREA)

    faces = any(shot.portrait is not None for shot in shots)
    for shot in shots:
        far = fars.get(shot.id)
        tiles = [tile(shot, view) for view in (0, 1, 3, 5)]
        portrait = np.full((cell, cell, 3), ground)
        if shot.portrait is not None:
            mask = shot.portrait[..., 3:].astype(np.float32) / 255
            portrait = cv2.resize(shot.portrait[..., :3] * mask + ground * (1 - mask), (cell, cell), interpolation=cv2.INTER_AREA)
        if faces:
            tiles.insert(0, portrait)
        if wide:
            tiles.append(tile(far or shot, 1))
        tiny = np.full((cell, GAME_PX * 2 + 24, 3), ground)
        for line, one in enumerate([shot, far] if far else [shot]):
            for column, ink in enumerate((None, 30)):
                top, left = 26 + line * (GAME_PX + 12), 8 + column * (GAME_PX + 8)
                tiny[top : top + GAME_PX, left : left + GAME_PX] = cv2.resize(tile(one, 1, ink), (GAME_PX, GAME_PX), interpolation=cv2.INTER_AREA)
        if faces and cell >= 200:
            tiny[136 : 136 + 56, 24 : 24 + 56] = cv2.resize(portrait, (56, 56), interpolation=cv2.INTER_AREA)
        row = np.hstack([*tiles, tiny]).astype(np.uint8).copy()
        bad = shot.name in problems or (far and far.name in problems)
        count = f"{shot.info['triangles']}" + (f" / {far.info['triangles']}" if far else "")
        cv2.putText(row, f"{shot.id}  {count}", (6, 14), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (30, 30, 200) if bad else (30, 30, 30), 1, cv2.LINE_AA)
        if bad:
            cv2.rectangle(row, (1, 1), (row.shape[1] - 2, cell - 2), (30, 30, 200), 2)
        rows.append(row)
    if cell > MEASURE_PX:
        cv2.imwrite(str(path), np.vstack(rows))
        return
    while len(rows) % 2:
        rows.append(np.full_like(rows[0], 220))
    half = len(rows) // 2
    cv2.imwrite(str(path), np.hstack([np.vstack(rows[:half]), np.vstack(rows[half:])]))


def differences(pairs, path):
    """Bóng hai bản chồng lên nhau, đủ 8 hướng: xám là chung, đỏ chỉ bản gần có, lam chỉ bản xa có."""
    rows = []
    for near, far in pairs:
        one, two = np.hstack(near.masks), np.hstack(far.masks)
        row = np.full((*one.shape, 3), 255, np.uint8)
        row[one & two], row[one & ~two], row[two & ~one] = (190, 190, 190), (60, 60, 230), (230, 120, 40)
        cv2.putText(row, near.id, (6, 14), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (30, 30, 30), 1, cv2.LINE_AA)
        rows.append(row)
    cv2.imwrite(str(path), np.vstack(rows))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("--report", type=Path)
    parser.add_argument("--faces", action="store_true", help="đo khuôn mặt, ảnh chụp bằng shoot.ts --faces")
    args = parser.parse_args()
    report = Report()
    if args.faces:
        check_faces(args.folder, report, args.report)
        return 1 if report.problems else 0
    check, problems = report.check, report.problems
    meta = json.loads((args.folder / "models.json").read_text())
    everything = [Shot(args.folder, m, meta["size"]) for m in meta["models"]]
    shots = {s.id: s for s in everything if not s.far}
    fars = {s.id: s for s in everything if s.far}

    back = {s.name: s.back_share() for s in everything}
    check("Mặt lộn ngược", f"≤ {LIMITS['back_share']:.1%} bóng", [([k], f"{k}: {v:.1%} nhìn thấy mặt sau") for k, v in back.items() if v > LIMITS["back_share"]], len(back))

    floating = {s.name: s.floating() for s in everything}
    check("Mảnh lơ lửng", "không có", [([k], f"{k}: mảnh rời {v:.1%} diện tích") for k, v in floating.items() if v > LIMITS["float_share"]], len(floating))

    found = []
    for s in everything:
        count, limit = s.info["triangles"], s.info["budget"]
        if count > limit:
            found.append(([s.name], f"{s.name}: {count} tam giác, ngân sách {limit}"))
    check("Ngân sách tam giác", "theo nhóm, từng bản", found, len(everything))

    match = {k: far_match(shots[k], far) for k, far in fars.items()}
    check("Bản xa giống bản gần", f"trùng ≥ {LIMITS['far_shape']:.0%} ở {GAME_PX}px", [([fars[k].name], f"{k}: bóng hai bản chỉ trùng {v:.0%} (nhìn từ {meta['yaws'][view]}°)") for k, (v, view) in match.items() if v < LIMITS["far_shape"]], len(match))

    found, total = [], 0
    for group, names in shape_groups(shots).items():
        for a, b in combinations(names, 2):
            total += 1
            score = same_shape(shots[a], shots[b])
            if score > LIMITS["same_shape"]:
                found.append(([a, b], f"{a} và {b}: bóng trùng {score:.0%} ({group})"))
    check("Bóng dáng dễ lẫn", f"trùng ≤ {LIMITS['same_shape']:.0%} ở {GAME_PX}px", found, total)

    found, total = [], 0
    for names in sect_groups(shots).values():
        for a, b in combinations(names, 2):
            total += 1
            gap = color_gap(shots[a], shots[b])
            if gap >= LIMITS["sect_color"]:
                continue
            score = same_shape(shots[a], shots[b])
            if score > LIMITS["sect_shape"]:
                found.append(([a, b], f"{a} và {b}: lệch màu {gap:.0f}, bóng trùng {score:.0%}"))
    check("Các phái khác nhau", f"lệch Lab ≥ {LIMITS['sect_color']:.0f} hoặc bóng trùng ≤ {LIMITS['sect_shape']:.0%}", found, total)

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

    kinds = defaultdict(list)
    for s in everything:
        kinds[s.id.split(":")[0], s.far].append(s.info)
    sizes = ["| Nhóm | Số model | Tam giác nhiều nhất | Trung bình | Dựng lâu nhất (ms) |", "| --- | --- | --- | --- | --- |"]
    for (kind, far), infos in kinds.items():
        counts = [i["triangles"] for i in infos]
        label = f"{kind} (bản xa)" if far else kind
        sizes.append(f"| {label} | {len(infos)} | {max(counts)} | {round(np.mean(counts))} | {max(i['buildMs'] for i in infos):.0f} |")
    report.write(args.report, sizes)

    for old in [*args.folder.glob("sheet-*.png"), *args.folder.glob("far-diff.png")]:
        old.unlink()
    unlike = [(shots[k], fars[k]) for k, (v, _) in match.items() if v < LIMITS["far_shape"]]
    if unlike:
        differences(unlike, args.folder / "far-diff.png")
    cell = 150 if meta["size"] <= MEASURE_PX else meta["size"]
    per_page = 16 if cell <= MEASURE_PX else 5
    groups = defaultdict(list)
    for shot in shots.values():
        groups[shot.id.split(":")[0]].append(shot)
    for kind, members in groups.items():
        for page in range(0, len(members), per_page):
            sheet(members[page : page + per_page], fars, problems, cell, args.folder / f"sheet-{kind}-{page // per_page + 1}.png")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
