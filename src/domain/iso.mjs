// @ts-check
// Изометрия для иллюстраций «Линия практики» (30.12.2026): фигуры задаём в объёме (x — вправо вниз, y — влево
// вниз, z — вверх), а линии SVG считает эта функция. Так все иллюстрации — под одним углом, как серые
// модели на обложках курсов. Проверяет tests/iso.test.mjs.

/** @typedef {[x: number, y: number, z: number]} Point3 */

const COS = Math.sqrt(3) / 2
const round = (/** @type {number} */ n) => Math.round(n * 10) / 10 || 0

/** @param {Point3} point */
export const project = ([x, y, z]) =>
  /** @type {[number, number]} */ ([round((x - y) * COS), round((x + y) / 2 - z)])

/**
 * Ломаная или многоугольник — готовое значение `d` для <path>.
 * @param {Point3[]} points
 * @param {boolean} [closed]
 */
export const isoPath = (points, closed = false) =>
  `${points.map((point, i) => `${i ? 'L' : 'M'}${project(point).join(' ')}`).join('')}${closed ? 'Z' : ''}`

/**
 * Три видимые грани бруса.
 * @param {Point3} at   ближний к началу координат нижний угол
 * @param {Point3} size ширина по x, глубина по y, высота
 */
export function isoBox([x, y, z], [w, d, h]) {
  const [x2, y2, z2] = [x + w, y + d, z + h]
  return {
    top: isoPath(
      [
        [x, y, z2],
        [x2, y, z2],
        [x2, y2, z2],
        [x, y2, z2],
      ],
      true,
    ),
    left: isoPath(
      [
        [x, y2, z],
        [x2, y2, z],
        [x2, y2, z2],
        [x, y2, z2],
      ],
      true,
    ),
    right: isoPath(
      [
        [x2, y, z],
        [x2, y2, z],
        [x2, y2, z2],
        [x2, y, z2],
      ],
      true,
    ),
  }
}
