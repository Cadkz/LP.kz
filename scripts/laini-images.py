"""Обработка поз Лайни (ИИ-консультант l-p.kz) из исходников ChatGPT. Способ — как у Кадди
на cad.kz (scripts/kaddi-images.py), правила — docs/DESIGN.md, «Лайни».

Запуск: python3 scripts/laini-images.py <папка «Лайни» из Загрузок>
Нужны Pillow, numpy, scipy. У каждой позы три картинки с одним рисунком: глаза открыты,
полуприкрыты, закрыты (файлы — в FILES ниже, папки «Лайни 1…12» и «Лайни голова»).

Что делает с каждой позой:
1. Убирает мелкий мусор: оставляет фигуру (непрозрачность > 40, куски от 150 px)
   и её сглаженный край в 4 px вокруг, остальное — прозрачное.
2. Обрезает по фигуре с полем 12 px и уменьшает вдвое (с учётом прозрачности, без светлой каймы).
3. Слои моргания: из картинок «полуприкрыты» и «закрыты» берутся только глаза (и брови над ними) —
   места, где они отличаются от открытых, по прямоугольникам с растушёвкой 10 px. Остальные
   отличия (рот, кончик хвоста — генерация рисует их чуть иначе) отбрасываются: при моргании
   двигаются только глаза.
4. MIRROR: отражает позу. «Думает» (think) в исходнике смотрит влево, а в окне чата Лайни
   стоит слева от сообщений — отражаем, чтобы смотрела вправо, на текст.
5. Голова (head) — из отдельного портрета: квадрат по фигуре, 256 px.

Готовые файлы — public/images/mascot/laini-<поза>.png, -half.png, -blink.png.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

OUT = Path(__file__).resolve().parent.parent / 'public' / 'images' / 'mascot'

G = 'Изображение ChatGPT 11 дек. 2026 г., '
# поза: (открыты, полуприкрыты, закрыты) — пути внутри папки «Лайни»
FILES = {
    'idle': ('Лайни 1/idle_eyes_open.png', 'Лайни 1/idle_eyes_half.png', 'Лайни 1/idle_eyes_closed_fixed.png'),
    'greeting': (
        'Лайни 2/234a6e2ebd3a93630cf1d6f6b55c1454.webp',
        'Лайни 2/greeting_eyes_half.png',
        'Лайни 2/greeting_eyes_closed.png',
    ),
    'think': (
        'Лайни 3/thinking_v3_eyes_open.png',
        'Лайни 3/thinking_v3_eyes_half.png',
        'Лайни 3/thinking_v3_eyes_closed.png',
    ),
    'sly': (f'Лайни 4/{G}11_33_17-1.png', f'Лайни 4/{G}11_39_48.png', f'Лайни 4/{G}11_39_54.png'),
    'laptop': ('Лайни 5/typing_v5_eyes_open.png', 'Лайни 5/typing_v5_eyes_half.png', 'Лайни 5/typing_v5_eyes_closed.png'),
    'present': (f'Лайни 6/{G}12_16_19.png', f'Лайни 6/{G}12_16_36.png', f'Лайни 6/{G}12_16_44.png'),
    'recommend': (
        'Лайни 7/recommendation_fixed_eyes_open.png',
        'Лайни 7/recommendation_fixed_eyes_half.png',
        'Лайни 7/recommendation_fixed_eyes_closed.png',
    ),
    'search': (f'лайни 8/{G}15_01_56.png', f'лайни 8/{G}15_02_03.png', f'лайни 8/{G}15_02_07.png'),
    'empty-cart': ('Лайни 9/basket_eyes_open.png', 'Лайни 9/basket_eyes_half.png', 'Лайни 9/basket_eyes_closed.png'),
    'not-found': (
        'Лайни 10/map_fixed_eyes_open.png',
        'Лайни 10/map_fixed_eyes_half.png',
        'Лайни 10/map_fixed_eyes_closed.png',
    ),
    'success': (f'Лайни 11/{G}16_45_24.png', f'Лайни 11/{G}16_45_38.png', f'Лайни 11/{G}16_45_45.png'),
    'certificate': (
        'Лайни 12/certificate_eyes_open.png',
        'Лайни 12/certificate_eyes_half.png',
        'Лайни 12/certificate_eyes_closed.png',
    ),
    'head': (
        'Лайни голова/laini_portrait_eyes_open.png',
        'Лайни голова/laini_portrait_eyes_half.png',
        'Лайни голова/laini_portrait_eyes_closed.png',
    ),
}
MIRROR = {'think'}

MARGIN = 12  # поле вокруг фигуры в исходных px
FEATHER = 20  # растушёвка слоя глаз в исходных px = 10 px в готовой картинке
EYE_PAD = 6  # запас вокруг найденного отличия глаз
EYE_ZONE = 40  # отличия дальше этого от глаз (рот, хвост) не берём
HEAD = 256  # сторона головы для чата


def load(path: Path) -> np.ndarray:
    return np.array(Image.open(path).convert('RGBA')).astype(np.float32)


def figure_mask(rgba: np.ndarray) -> np.ndarray:
    """Где фигура: плотные куски от 150 px и сглаженный край в 4 px вокруг них."""
    solid = rgba[:, :, 3] > 40
    labels, count = nd.label(solid, structure=np.ones((3, 3)))
    sizes = nd.sum(solid, labels, range(1, count + 1))
    keep = np.isin(labels, [i + 1 for i, s in enumerate(sizes) if s >= 150])
    return nd.binary_dilation(keep, iterations=4)


def diff_regions(opened: np.ndarray, other: np.ndarray, mask: np.ndarray) -> list[tuple[int, int, int, int, float]]:
    """Куски, где картинка отличается от открытых глаз: (x0, y0, x1, y1, площадь)."""
    both = (opened[:, :, 3] > 200) & (other[:, :, 3] > 200) & mask
    diff = (np.abs(opened[:, :, :3] - other[:, :, :3]).max(2) > 60) & both
    diff = nd.binary_opening(diff, iterations=2)
    labels, count = nd.label(nd.binary_dilation(diff, iterations=8))
    sizes = nd.sum(diff, labels, range(1, count + 1))
    out = []
    for size, box in zip(sizes, nd.find_objects(labels)):
        if size >= 300:
            out.append((box[1].start, box[0].start, box[1].stop, box[0].stop, float(size)))
    return out


def eye_mask(opened: np.ndarray, half: np.ndarray, closed: np.ndarray, mask: np.ndarray) -> np.ndarray:
    """Глаза: два самых больших отличия закрытых глаз от открытых; к ним — отличия полуприкрытых
    и закрытых, которые касаются этих мест (брови, нижнее веко). Прямоугольники с растушёвкой."""
    h, w = mask.shape
    closed_regions = sorted(diff_regions(opened, closed, mask), key=lambda r: -r[4])[:2]
    zone = np.zeros((h, w), bool)
    for x0, y0, x1, y1, _ in closed_regions:
        zone[max(y0 - EYE_ZONE, 0) : y1 + EYE_ZONE, max(x0 - EYE_ZONE, 0) : x1 + EYE_ZONE] = True
    rects = np.zeros((h, w), bool)
    for x0, y0, x1, y1, _ in diff_regions(opened, half, mask) + diff_regions(opened, closed, mask):
        if not zone[y0:y1, x0:x1].any():
            continue
        rects[max(y0 - EYE_PAD, 0) : y1 + EYE_PAD, max(x0 - EYE_PAD, 0) : x1 + EYE_PAD] = True
    rects &= zone
    dist = nd.distance_transform_edt(~rects)
    return np.clip(1 - dist / FEATHER, 0, 1)


def clean(rgba: np.ndarray, mask: np.ndarray) -> np.ndarray:
    out = rgba.copy()
    out[:, :, 3] *= mask
    return out


def halve(rgba: np.ndarray) -> Image.Image:
    """Уменьшить вдвое с учётом прозрачности (без светлой каймы по краю)."""
    a = rgba[:, :, 3:4] / 255
    pre = np.concatenate([rgba[:, :, :3] * a, rgba[:, :, 3:4]], axis=2)
    h, w = pre.shape[:2]
    small = np.stack(
        [
            np.array(
                Image.fromarray(pre[:, :, i].astype(np.float32), mode='F').resize(
                    (w // 2, h // 2), Image.Resampling.LANCZOS
                )
            )
            for i in range(4)
        ],
        axis=2,
    )
    alpha = np.clip(small[:, :, 3], 0, 255)
    safe = np.where(alpha > 0, alpha / 255, 1)
    rgb = np.clip(small[:, :, :3] / safe[:, :, None], 0, 255)
    rgb[alpha <= 0.5] = 0
    return Image.fromarray(np.dstack([rgb, alpha]).round().astype(np.uint8), 'RGBA')


def crop_box(mask: np.ndarray, square: bool = False) -> tuple[int, int, int, int]:
    ys, xs = np.nonzero(mask)
    h, w = mask.shape
    x0, y0 = xs.min() - MARGIN, ys.min() - MARGIN
    x1, y1 = xs.max() + 1 + MARGIN, ys.max() + 1 + MARGIN
    if square:
        side = max(x1 - x0, y1 - y0)
        cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
        x0, y0, x1, y1 = cx - side // 2, cy - side // 2, cx - side // 2 + side, cy - side // 2 + side
    x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w), min(y1, h)
    # чётные размеры, чтобы уменьшение вдвое было точным
    return x0, y0, x1 - (x1 - x0) % 2, y1 - (y1 - y0) % 2


def save(img: Image.Image, name: str) -> None:
    path = OUT / name
    img.save(path, optimize=True)
    print(f'    {name}: {img.width} × {img.height}, {path.stat().st_size // 1024} КБ')


def process(src: Path, pose: str) -> None:
    print(pose)
    o, hf, c = FILES[pose]
    opened = load(src / o)
    half_raw, closed_raw = load(src / hf), load(src / c)
    mask = figure_mask(opened)
    eyes = eye_mask(opened, half_raw, closed_raw, mask)
    layers = {'': clean(opened, mask)}
    for suffix, raw in (('-half', half_raw), ('-blink', closed_raw)):
        layer = clean(raw, mask)
        layer[:, :, 3] *= eyes
        layers[suffix] = layer
    if pose in MIRROR:
        layers = {k: v[:, ::-1].copy() for k, v in layers.items()}
        mask = mask[:, ::-1]
    x0, y0, x1, y1 = crop_box(mask, square=pose == 'head')
    for suffix, layer in layers.items():
        img = halve(layer[y0:y1, x0:x1])
        if pose == 'head':
            img = img.resize((HEAD, HEAD), Image.Resampling.LANCZOS)
        save(img, f'laini-{pose}{suffix}.png')


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit('Укажите папку с исходниками: python3 scripts/laini-images.py <папка «Лайни»>')
    src = Path(sys.argv[1])
    OUT.mkdir(parents=True, exist_ok=True)
    for pose in FILES:
        process(src, pose)


if __name__ == '__main__':
    main()
