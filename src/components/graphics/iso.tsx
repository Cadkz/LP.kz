import type { ReactNode } from 'react'
import { isoBox, isoPath, type Point3 } from '@/domain/iso.mjs'
import g from './Graphic.module.css'

/** Плоскость, на которой рисуют: экран, лист на столе, грань стены. u — вправо, v — вниз (на полу — на себя). */
type Plane = (u: number, v: number) => Point3

type Tone = 'plain' | 'accent'

/** Брус: верх, левая грань в тени, правая. accent — красная деталь. */
export function Box({ at, size, tone = 'plain' }: { at: Point3; size: Point3; tone?: Tone }) {
  const { top, left, right } = isoBox(at, size)
  const own = tone === 'accent'
  // Заливка красной детали полупрозрачна — под ней своя непрозрачная грань.
  return (
    <>
      <path className={g.face} d={`${top}${left}${right}`} />
      {own ? (
        <path className={g.tint} d={`${top}${left}${right}`} />
      ) : (
        <path className={g.shade} d={left} />
      )}
    </>
  )
}

/** Ломаная в объёме. */
export function Line({ points, tone }: { points: Point3[]; tone?: 'accent' | 'faint' }) {
  return <path className={tone && g[tone]} d={isoPath(points)} />
}

/** Многоугольник в объёме: грань, красная грань или сплошная красная. */
export function Shape({
  points,
  tone = 'face',
}: {
  points: Point3[]
  tone?: 'face' | 'shade' | 'tint' | 'solid'
}) {
  return <path className={g[tone]} d={isoPath(points, true)} />
}

/** Прямоугольник на плоскости. */
export const rect = (plane: Plane, u: number, v: number, w: number, h: number) => [
  plane(u, v),
  plane(u + w, v),
  plane(u + w, v + h),
  plane(u, v + h),
]

/** Пол или стол на высоте z. */
export const floor =
  (x: number, y: number, z = 0): Plane =>
  (u, v) => [x + u, y + v, z]

/** Стена, видимая слева (по x), отсчёт от верхнего левого угла. */
export const wallLeft =
  (x: number, y: number, top: number): Plane =>
  (u, v) => [x + u, y, top - v]

/** Стена, видимая справа (по y): слева на рисунке — дальняя сторона по y. */
export const wallRight =
  (x: number, y: number, top: number): Plane =>
  (u, v) => [x, y - u, top - v]

/** Узел линии на полу — плоский квадрат. */
export function Node({ x, y, tone = 'face' }: { x: number; y: number; tone?: 'face' | 'solid' }) {
  return <Shape points={rect(floor(x - 2, y - 2), 0, 0, 4, 4)} tone={tone} />
}

/**
 * Рабочее место: стол, табурет и монитор. facing — куда смотрит экран: left — виден слева, right —
 * справа. children — что на экране (22 × 15), получает его плоскость.
 */
export function Workplace({
  x,
  y,
  facing,
  screen,
}: {
  x: number
  y: number
  facing: 'left' | 'right'
  screen: (plane: Plane) => ReactNode
}) {
  const left = facing === 'left'
  const [w, d] = left ? [32, 18] : [18, 32]
  const at = (u: number, v: number, z: number): Point3 =>
    left ? [x + u, y + v, z] : [x + v, y + u, z]
  const size = (u: number, v: number, z: number): Point3 => (left ? [u, v, z] : [v, u, z])
  const plane = left ? wallLeft(x + 5, y + 6, 38) : wallRight(x + 6, y + 27, 38)
  return (
    <>
      <Line
        points={[
          [x + w, y, 0],
          [x + w, y, 16],
        ]}
      />
      <Line
        points={[
          [x, y + d, 0],
          [x, y + d, 16],
        ]}
      />
      <Box at={[x, y, 16]} size={[w, d, 2]} />
      <Line
        points={[
          [x + w, y + d, 0],
          [x + w, y + d, 16],
        ]}
      />
      <Box at={at(13, 3.5, 18)} size={size(6, 3, 5)} />
      <Box at={at(5, 4, 23)} size={size(22, 2, 15)} />
      {screen(plane)}
      <Shape points={[at(9, 11, 18), at(23, 11, 18), at(23, 15, 18), at(9, 15, 18)]} />
    </>
  )
}
