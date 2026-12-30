import type { Point3 } from '@/domain/iso.mjs'
import { Box, Line, rect, Shape, wallLeft, wallRight } from './iso'

/** Плоскость рисунка: экран, лист, доска. */
type Plane = (u: number, v: number) => Point3

/** Каркас здания: этажи и колонны, красная — балка второго этажа. */
export function Building({ x, y, floors = 3 }: { x: number; y: number; floors?: number }) {
  const [w, h] = [34, 15]
  const posts: [number, number][] = [
    [0, 0],
    [w - 3, 0],
    [0, w - 3],
    [w - 3, w - 3],
  ]
  return (
    <>
      <Box at={[x - 6, y - 6, 0]} size={[w + 12, w + 12, 3]} />
      {Array.from({ length: floors }, (_, i) => {
        const z = 3 + i * (h + 2.5)
        return (
          <g key={z}>
            {posts.map(([dx, dy]) => (
              <Box key={`${dx}-${dy}`} at={[x + dx, y + dy, z]} size={[3, 3, h]} />
            ))}
            <Box at={[x, y, z + h]} size={[w, w, 2.5]} />
            {i === 1 && (
              <Shape points={rect(wallLeft(x, y + w, z + h + 2.5), 0, 0, w, 2.5)} tone="solid" />
            )}
            {i === 1 && (
              <Shape
                points={rect(wallRight(x + w, y + w, z + h + 2.5), 0, 0, w, 2.5)}
                tone="solid"
              />
            )}
          </g>
        )
      })}
    </>
  )
}

/** Тот же каркас на экране: фасад с красной балкой. */
export const frameOnScreen = (plane: Plane) => (
  <>
    <Line points={[plane(6, 13), plane(6, 3), plane(16, 3), plane(16, 13)]} />
    <Line points={[plane(11, 3), plane(11, 13)]} />
    <Line points={[plane(3, 13), plane(19, 13)]} />
    <Line points={[plane(6, 8), plane(16, 8)]} tone="accent" />
  </>
)

/** План на листе: стены комнат, красная — одна. Размер 60 × 40 от угла листа. */
export function PlanLines({ plane }: { plane: Plane }) {
  return (
    <>
      <Shape points={rect(plane, 0, 0, 60, 40)} />
      <Line points={[plane(24, 0), plane(24, 14)]} />
      <Line points={[plane(24, 22), plane(24, 40)]} />
      <Line points={[plane(24, 24), plane(40, 24)]} />
      <Line points={[plane(48, 24), plane(60, 24)]} />
    </>
  )
}

/** Домик из учебного примера: корпус, крыша и красная дверь — та же, что на обложке курса. */
export function House({ x, y, z = 0 }: { x: number; y: number; z?: number }) {
  return (
    <>
      <Box at={[x, y, z]} size={[34, 28, 18]} />
      <Box at={[x - 2, y - 2, z + 18]} size={[38, 32, 2.5]} />
      <Box at={[x + 14, y, z + 20.5]} size={[20, 28, 13]} />
      <Box at={[x + 12, y - 2, z + 33.5]} size={[24, 32, 2.5]} />
      <Shape points={rect(wallLeft(x, y + 28, z + 18), 5, 5, 7, 13)} tone="solid" />
      <Shape points={rect(wallLeft(x, y + 28, z + 18), 17, 5, 13, 7)} />
      <Shape points={rect(wallRight(x + 34, y + 28, z + 18), 6, 5, 16, 7)} />
      <Shape points={rect(wallLeft(x, y + 28, z + 33.5), 18, 3.5, 12, 6)} />
      <Shape points={rect(wallRight(x + 34, y + 28, z + 33.5), 6, 3.5, 16, 6)} />
    </>
  )
}

/** Фасад того же домика на экране. */
export const houseOnScreen =
  (scale = 1) =>
  (plane: Plane) => {
    const at = (u: number, v: number) => plane(u * scale, v * scale)
    return (
      <>
        <Shape points={rect(at, 3, 7, 16, 6)} />
        <Shape points={rect(at, 9, 2, 10, 5)} />
        <Shape points={rect(at, 5, 9, 2.5, 4)} tone="solid" />
      </>
    )
  }

export const blankScreen = (plane: Plane) => (
  <Line points={[plane(4, 11), plane(10, 11)]} tone="faint" />
)
