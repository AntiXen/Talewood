"""Cut sprites out of the green-screen sheets for the Talewood 2.5D garden.

Usage: python3 -I cut.py SRC_DIR OUT_DIR
Writes webp sprites with alpha plus manifest.json (size and ground anchor).
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

SRC = Path(sys.argv[1])
OUT = Path(sys.argv[2])
# optional third argument: only cut these sheets (comma separated) and merge into the existing manifest
ONLY = set(sys.argv[3].split(",")) if len(sys.argv) > 3 else None
OUT.mkdir(parents=True, exist_ok=True)


def key(rgb: np.ndarray, hard: float, soft: float, pocket_k: float = 0.75, unmix: bool = False):
    """Return alpha 0..1. Background colour is sampled from the border."""
    h, w, _ = rgb.shape
    border = np.concatenate([rgb[:4].reshape(-1, 3), rgb[-4:].reshape(-1, 3),
                             rgb[:, :4].reshape(-1, 3), rgb[:, -4:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    f = rgb.astype(np.float32)
    # distance in a chroma-weighted space: green excess matters most
    d = np.sqrt(((f - bg) ** 2 * np.array([1.0, 0.6, 1.0])).sum(-1))
    near = d < soft
    lab, _ = ndimage.label(near)
    edge_ids = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    edge_ids = edge_ids[edge_ids > 0]
    connected = np.isin(lab, edge_ids)
    alpha = np.ones((h, w), np.float32)
    # background reachable from the border: soft ramp
    ramp = np.clip((d - hard) / (soft - hard), 0, 1)
    alpha = np.where(connected, ramp, alpha)
    # enclosed pockets (between branches) that are clearly bg colour
    alpha = np.where(d < hard, 0, alpha)
    # also key pockets that are very green-dominant and close to bg
    g_excess = f[..., 1] - np.maximum(f[..., 0], f[..., 2])
    bg_excess = bg[1] - max(bg[0], bg[2])
    pocket = (g_excess > bg_excess * pocket_k) & (d < soft * 3)
    alpha = np.where(pocket, np.minimum(alpha, ramp), alpha)
    alpha = ndimage.uniform_filter(alpha, 2)
    if unmix:
        # treat green-tinted glow as foreground mixed with the screen colour
        t = np.clip(g_excess / max(bg_excess, 1), 0, 0.97)
        t = np.where(g_excess > 8, t, 0)
        fg = (f - t[..., None] * bg) / (1 - t[..., None])
        rgb[...] = fg.clip(0, 255).astype(np.uint8)
        alpha = alpha * (1 - t)
    return alpha, d / soft


def despill(rgb: np.ndarray, alpha: np.ndarray, near: np.ndarray, gate: float = 1.5) -> np.ndarray:
    f = rgb.astype(np.float32)
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    lim = np.maximum(r, b) * 1.05 + 6
    # only despill pixels near the edge (partially transparent or bordering bg)
    edge = ndimage.binary_dilation(alpha < 0.98, iterations=3)
    g2 = np.where(edge & (near < gate) & (g > lim), lim, g)
    return np.stack([r, g2, b], -1).clip(0, 255).astype(np.uint8)


def save_sprite(rgb, alpha, near, name, pad=4, max_w=None, gate=1.5):
    a = alpha > 0.06
    lab, n = ndimage.label(ndimage.binary_dilation(a, iterations=6))
    if n == 0:
        raise SystemExit(f"empty sprite {name}")
    sizes = ndimage.sum(a, lab, range(1, n + 1))
    keep = [i + 1 for i, s in enumerate(sizes) if s > sizes.max() * 0.12]
    mask = np.isin(lab, keep) & a
    ys, xs = np.where(mask)
    y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad + 1, rgb.shape[0])
    x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad + 1, rgb.shape[1])
    al = np.where(np.isin(lab, keep), alpha, 0)[y0:y1, x0:x1]
    px = despill(rgb[y0:y1, x0:x1], al, near[y0:y1, x0:x1], gate)
    img = Image.fromarray(np.dstack([px, (al * 255).astype(np.uint8)]), "RGBA")
    if max_w and img.width > max_w:
        img = img.resize((max_w, round(img.height * max_w / img.width)), Image.LANCZOS)
    img.save(OUT / f"{name}.webp", "WEBP", quality=86, method=6)
    return {"w": img.width, "h": img.height}


def grid(sheet, rows, cols, names, hard, soft, pocket_k=0.75, gate=1.5, unmix=False, row_edges=None):
    if ONLY is not None and sheet not in ONLY:
        return {}
    rgb = np.array(Image.open(SRC / sheet).convert("RGB"))
    alpha, near = key(rgb, hard, soft, pocket_k, unmix)
    h, w = alpha.shape
    out = {}
    for i, name in enumerate(names):
        if name is None:
            continue
        r, c = divmod(i, cols)
        if row_edges:
            ys, ye = int(row_edges[r] * h), int(row_edges[r + 1] * h)
        else:
            ys, ye = r * h // rows, (r + 1) * h // rows
        xs, xe = c * w // cols, (c + 1) * w // cols
        out[name] = save_sprite(rgb[ys:ye, xs:xe], alpha[ys:ye, xs:xe], near[ys:ye, xs:xe], name, gate=gate)
    return out


manifest = json.loads((OUT / "manifest.json").read_text()) if ONLY is not None and (OUT / "manifest.json").exists() else {}

manifest.update(grid("flowers_a.jpg", 3, 4, [
    "flower-rose-0", "flower-rose-1", "flower-rose-2", "flower-rose-3",
    "flower-tulip-0", "flower-tulip-1", "flower-tulip-2", "flower-tulip-3",
    "flower-daisy-0", "flower-daisy-1", "flower-daisy-2", "flower-daisy-3",
], 26, 48, 9))

manifest.update(grid("flowers_b.jpg", 3, 4, [
    "flower-sunflower-0", "flower-sunflower-1", "flower-sunflower-2", "flower-sunflower-3",
    "flower-forgetmenot-0", "flower-forgetmenot-1", "flower-forgetmenot-2", "flower-forgetmenot-3",
    "flower-lavender-0", "flower-lavender-1", "flower-lavender-2", "flower-lavender-3",
], 55, 100, 0.6, 2.2, False, [0, 0.395, 0.69, 1]))  # brighter screen; soil of row one dips below a third

manifest.update(grid("clouds.png", 2, 3, [f"cloud-{i}" for i in range(1, 7)], 55, 100, 0.6, 6.0, True))
manifest.update(grid("grass.jpg", 2, 4, [f"grass-{i}" for i in range(1, 9)], 50, 95, 0.6, 2.0))
manifest.update(grid("grass_winter.jpg", 2, 4, [f"grass-winter-{i}" for i in range(1, 9)], 55, 100, 0.6, 6.0, True))

manifest.update(grid("premium.jpg", 2, 4, [
    "butterflies", "skylantern", "cake", "rainbow",
    "birdbath", "chime", "statue", "bench",
], 60, 110, 0.4, 6.0, True))

manifest.update(grid("everyday.jpg", 3, 5, [
    "candle", "tealight", "porchlight", "heart", "bouquet",
    "wreath", "ball", "rope", "mouse", "bone",
    "bowl", "collar", "pawstone", "frame", "pinwheel",
], 60, 110))

manifest.update(grid("centerpieces.jpg", 2, 4, [
    "cp-mound", "cp-riverstone", "cp-stonebed", "cp-flowerbed",
    "cp-heart", "cp-headstone", "cp-slate", "cp-pebble",
], 50, 95))

for season in ([] if ONLY is not None else ["spring", "summer", "autumn", "winter"]):
    rgb = np.array(Image.open(SRC / f"tree_{season}.jpg").convert("RGB"))
    # the bare and autumn trees have no green of their own, so green fringes can be unmixed
    alpha, near = key(rgb, 24, 50, 0.85, season in ("winter", "autumn"))
    manifest[f"tree-{season}"] = save_sprite(rgb, alpha, near, f"tree-{season}")

# backdrops: plain re-encode, two sizes
for season in ([] if ONLY is not None and "scenes" not in ONLY else ["spring", "summer", "autumn", "winter"]):
    im = Image.open(SRC / f"scene_{season}.jpg").convert("RGB")
    im.save(OUT / f"scene-{season}.webp", "WEBP", quality=82, method=6)
    im.resize((768, round(im.height * 768 / im.width)), Image.LANCZOS).save(
        OUT / f"scene-{season}-m.webp", "WEBP", quality=80, method=6)

(OUT / "manifest.json").write_text(json.dumps(manifest, indent=1))
print(len(manifest), "sprites")
