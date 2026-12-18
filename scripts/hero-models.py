"""Модели для первого экрана главной: из обложки убирается тёмно-коричневый фон, остаётся одна
модель на прозрачном фоне, обрезанная по краям (src/components/HeroStage). Фон обложек — ровный
--color-ink (#473C3C), сама модель серая или с красной деталью, поэтому её отделяем по цвету.
Запуск: python3 scripts/hero-models.py 1 8 4 7 12b 10 15  (нужен opencv-python-headless)."""

import sys

import cv2
import numpy as np

INK = np.array([60, 60, 71], np.float32)  # --color-ink, порядок BGR
NEAR, FAR = 7.0, 26.0  # отличие от фона: до NEAR — фон, от FAR — модель, между — мягкий край
PAD = 0.04  # поле вокруг модели, доля большей стороны
WIDTH = 1400

for name in sys.argv[1:]:
    source = cv2.imread(f'public/images/covers/{name}.webp').astype(np.float32)
    smooth = cv2.GaussianBlur(source, (0, 0), 0.8)
    distance = np.linalg.norm(smooth - INK, axis=2)
    alpha = np.clip((distance - NEAR) / (FAR - NEAR), 0, 1)
    # Крапинки шума на фоне и дырки внутри модели — убрать.
    solid = (alpha > 0.5).astype(np.uint8)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(solid, 8)
    keep = np.zeros(count, bool)
    keep[1:] = stats[1:, cv2.CC_STAT_AREA] > solid.size * 0.0004
    body = cv2.dilate(keep[labels].astype(np.uint8), np.ones((9, 9), np.uint8))
    alpha *= body
    # Край без коричневой каймы: убираем подмешанный фон из полупрозрачных пикселей.
    a = np.maximum(alpha, 1e-3)[..., None]
    color = np.clip((source - INK * (1 - a)) / a, 0, 255)
    color = np.where(alpha[..., None] > 0.02, color, 0)
    ys, xs = np.nonzero(alpha > 0.05)
    pad = round(max(source.shape[:2]) * PAD)
    top, bottom = max(ys.min() - pad, 0), min(ys.max() + pad, source.shape[0])
    left, right = max(xs.min() - pad, 0), min(xs.max() + pad, source.shape[1])
    out = np.dstack([color, alpha * 255])[top:bottom, left:right]
    height = round(out.shape[0] * WIDTH / out.shape[1])
    out = cv2.resize(out, (WIDTH, height), interpolation=cv2.INTER_AREA)
    cv2.imwrite(
        f'public/images/hero-models/{name}.webp',
        out.round().astype(np.uint8),
        [cv2.IMWRITE_WEBP_QUALITY, 88],
    )
    print(name, out.shape[1], 'x', out.shape[0])
