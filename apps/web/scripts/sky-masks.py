"""Sky masks for the garden backdrops: white where the painted sky is open, so drifting clouds pass
behind the trees and hills. Usage: python3 -I skymask.py SRC_DIR OUT_DIR"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

src, out = Path(sys.argv[1]), Path(sys.argv[2])
for season in ["spring", "summer", "autumn", "winter"]:
    im = Image.open(src / f"scene_{season}.jpg").convert("RGB")
    a = np.asarray(im).astype(np.float32)
    h, w, _ = a.shape
    # sky is smooth: low local variation in colour
    var = sum(ndimage.uniform_filter(a[..., c] ** 2, 7) - ndimage.uniform_filter(a[..., c], 7) ** 2 for c in range(3))
    smooth = var < 60
    # and close to the sky colour of its own row, sampled where the sky is surely open
    ref = np.median(a[: int(h * 0.12), int(w * 0.35): int(w * 0.65)].reshape(-1, 3), axis=0)
    rows = np.zeros((h, 3), np.float32)
    for y in range(h):
        seg = a[y, int(w * 0.3): int(w * 0.7)]
        rows[y] = np.median(seg, axis=0)
    d = np.sqrt(((a - rows[:, None, :]) ** 2).sum(-1))
    near = d < 75
    cand = smooth & near
    cand[int(h * 0.42):] = False  # nothing below the fence line
    lab, n = ndimage.label(cand)
    top = np.unique(lab[:3][lab[:3] > 0])
    m = np.isin(lab, top)
    m = ndimage.binary_closing(m, iterations=3)
    m = ndimage.binary_opening(m, iterations=2)
    img = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.5))
    img.save(out / f"sky-{season}.png")
    print(season, round(m.mean(), 3))
