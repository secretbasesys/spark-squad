"""원화 -> 픽셀 아트(다운샘플 + 팔레트 양자화 + NEAREST 업스케일) -> WebP."""
import os, sys
import numpy as np
import cv2
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "assets_raw")
DST = os.path.join(ROOT, "assets")
os.makedirs(DST, exist_ok=True)


def chroma(path):
    """초록 배경 제거. 반환: RGBA ndarray."""
    img = Image.open(path).convert("RGB")
    a = np.array(img).astype(np.int16)
    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    # 순수 초록과의 거리 기반
    mask = (g > 120) & (g - r > 45) & (g - b > 45)
    alpha = np.where(mask, 0, 255).astype(np.uint8)
    # 경계 정리: 알파 침식 후 살짝 번짐
    alpha = cv2.erode(alpha, np.ones((3, 3), np.uint8), iterations=1)
    rgba = np.dstack([np.array(img), alpha])
    ys, xs = np.where(alpha > 30)
    if len(xs) == 0:
        raise SystemExit("empty cutout " + path)
    pad = 6
    x0, x1 = max(0, xs.min() - pad), min(rgba.shape[1], xs.max() + 1 + pad)
    y0, y1 = max(0, ys.min() - pad), min(rgba.shape[0], ys.max() + 1 + pad)
    return rgba[y0:y1, x0:x1]


def pixelize(rgba, w, h, colors=40, out_w=None, out_h=None):
    """작게 줄이고 팔레트 양자화 후 NEAREST로 키움."""
    im = Image.fromarray(rgba, "RGBA")
    # 알파 보존하며 리사이즈
    small = im.resize((w, h), Image.LANCZOS)
    arr = np.array(small)
    rgb = Image.fromarray(arr[:, :, :3], "RGB")
    q = rgb.quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE).convert("RGB")
    out = np.array(q)
    alpha = arr[:, :, 3]
    alpha = np.where(alpha > 110, 255, 0).astype(np.uint8)
    # 가장자리 1px 축소 (계단 정리)
    alpha = cv2.erode(alpha, np.ones((2, 2), np.uint8), iterations=1)
    res = np.dstack([out, alpha])
    big = Image.fromarray(res, "RGBA")
    if out_w:
        big = big.resize((out_w, out_h), Image.NEAREST)
    return big


def fit_square(rgba, w, h, pad=1.0, anchor="bottom"):
    sh, sw = rgba.shape[:2]
    s = min(w * pad / sw, h * pad / sh)
    nw, nh = max(1, int(sw * s)), max(1, int(sh * s))
    im = Image.fromarray(rgba, "RGBA").resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ox = (w - nw) // 2
    oy = h - nh if anchor == "bottom" else (h - nh) // 2
    canvas.paste(im, (ox, oy), im)
    return canvas


def save_sprite(name, px=160, out=480, colors=56, pad=0.97):
    rgba = chroma(os.path.join(SRC, name + ".png"))
    sq = fit_square(rgba, px, px, pad=pad)
    arr = np.array(sq)
    small = pixelize(arr, px, px, colors=colors)
    p = os.path.join(DST, name + ".webp")
    small.save(p, "WEBP", quality=88, method=6, lossless=False)
    return os.path.getsize(p)


def save_tile(name, px=64, out=256, colors=32):
    img = Image.open(os.path.join(SRC, name + ".png")).convert("RGB")
    iw, ih = img.size
    s = min(iw, ih)
    img = img.crop(((iw - s) // 2, (ih - s) // 2, (iw - s) // 2 + s, (ih - s) // 2 + s)).resize((px, px), Image.LANCZOS)
    q = img.quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE).convert("RGB")
    q = q.resize((out, out), Image.NEAREST)
    p = os.path.join(DST, name + ".webp")
    q.save(p, "WEBP", quality=86, method=6)
    return os.path.getsize(p)


def save_scene(name, w=1280, h=720, q=78):
    img = Image.open(os.path.join(SRC, name + ".png")).convert("RGB")
    iw, ih = img.size
    t = w / h
    if iw / ih > t:
        nw = int(ih * t)
        img = img.crop(((iw - nw) // 2, 0, (iw - nw) // 2 + nw, ih))
    else:
        nh = int(iw / t)
        img = img.crop((0, (ih - nh) // 2, iw, (ih - nh) // 2 + nh))
    img = img.resize((w, h), Image.LANCZOS)
    p = os.path.join(DST, name + ".webp")
    img.save(p, "WEBP", quality=q, method=6)
    return os.path.getsize(p)


SPRITES = ["u_ram", "u_hook", "u_swap", "u_nova",
           "e_needler", "e_slammer", "e_charger", "e_spawner", "e_beam", "e_shield",
           "e_reaver", "e_drone", "e_welder", "obj_core", "p_barrel", "e_buster", "u_pin",
           "u_volt", "u_blaze", "e_sniper", "e_smog", "e_shard", "e_warden", "e_swarmer", "e_turret", "e_leech", "e_stalker"]
BOSSES = ["b_thorn", "b_forge", "b_frost", "b_eater", "b_abyss"]
TILES = ["t_grass", "t_lava", "t_ice", "t_metal", "t_water", "t_wall", "t_chasm", "t_crack", "t_conduit", "t_steam"]
SCENES = ["bg_title", "bg_field", "bg_volcano", "bg_glacier", "bg_orbit", "bg_abyss", "bg_ending"]

names = sys.argv[1:] or (SPRITES + BOSSES + TILES + SCENES)
for n in names:
    if not os.path.exists(os.path.join(SRC, n + ".png")):
        print("MISSING", n); continue
    if n in BOSSES:
        sz = save_sprite(n, px=192, out=576, colors=64, pad=0.99)
    elif n in SPRITES:
        sz = save_sprite(n, px=160, out=480, colors=56)
    elif n in TILES:
        sz = save_tile(n)
    else:
        sz = save_scene(n)
    print(n, round(sz / 1024, 1), "KB", flush=True)
print("DONE")
