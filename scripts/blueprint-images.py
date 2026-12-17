"""Чертежи для первого экрана главной: из обложки направления получается контурный чертёж
(светлые линии на тёмно-коричневом, красная деталь — красными линиями). Тот же кадр и размер,
что у обложки: на сайте одна картинка лежит поверх другой (src/components/HeroStage).
Запуск: python3 scripts/blueprint-images.py 1 8 4 7 12b 10 15  (нужен opencv-python-headless)."""

import sys

import cv2
import numpy as np

INK = np.array([60, 60, 71], np.float32)  # --color-ink, порядок BGR
LINE = np.array([201, 220, 228], np.float32)  # --color-sand
RED = np.array([72, 84, 245], np.float32)
WIDTH = 1900

for name in sys.argv[1:]:
    source = cv2.imread(f'public/images/covers/{name}.webp')
    smooth = cv2.bilateralFilter(source, 9, 28, 7)
    # Перепады яркости по каждому каналу: видны и серые грани, и граница красной детали.
    grad = np.zeros(source.shape[:2], np.float32)
    for channel in cv2.split(smooth):
        gray = channel.astype(np.float32)
        fine = cv2.GaussianBlur(gray, (0, 0), 0.9)
        wide = cv2.GaussianBlur(gray, (0, 0), 1.9)
        grad = np.maximum(grad, fine - wide)
    lines = np.clip((grad - 1.6) / 6.0, 0, 1) ** 0.8
    b, g, r = [c.astype(np.float32) for c in cv2.split(smooth)]
    red = np.clip((r - np.maximum(b, g) - 45) / 60, 0, 1)
    red = cv2.GaussianBlur(cv2.dilate(red, np.ones((5, 5))), (0, 0), 1.5)[..., None]
    color = LINE * (1 - red) + RED * red
    alpha = lines[..., None] * 0.92
    # Красная деталь слегка залита штриховкой — как выделение на чертеже.
    yy, xx = np.mgrid[0 : source.shape[0], 0 : source.shape[1]]
    hatch = (((xx + yy) % 16) < 2).astype(np.float32)[..., None]
    alpha = np.maximum(alpha, hatch * red * 0.55)
    out = INK * (1 - alpha) + color * alpha
    height = round(source.shape[0] * WIDTH / source.shape[1])
    out = cv2.resize(out, (WIDTH, height), interpolation=cv2.INTER_AREA)
    cv2.imwrite(
        f'public/images/blueprint/{name}.webp', out.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82]
    )
