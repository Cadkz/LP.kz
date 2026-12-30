import { Box, floor, Line, rect, Shape, wallLeft } from './iso'
import { PlanLines } from './models'
import { Scene } from './Scene'

/** Сертификация: документ с красной печатью рядом с чертежом, из которого поднимаются стены. */
export function CertificateScene() {
  const sheet = floor(0, 0, 2)
  const page = wallLeft(-8, 66, 66)
  return (
    <Scene box="-66 -40 143 109">
      <Box at={[-6, -6, 0]} size={[86, 60, 2]} />
      <Line points={[sheet(-2, 50), sheet(76, 50), sheet(76, -2)]} tone="faint" />
      <PlanLines plane={floor(4, 2, 2)} />
      <Box at={[4, 2, 2]} size={[60, 2, 16]} />
      <Box at={[4, 2, 2]} size={[2, 40, 16]} />
      <Box at={[28, 4, 2]} size={[2, 12, 16]} />
      <Box at={[-8, 64, 0]} size={[52, 2, 66]} />
      <Shape points={rect(page, 4, 4, 44, 58)} />
      <Line points={[page(10, 13), page(34, 13)]} />
      <Line points={[page(10, 21), page(42, 21)]} tone="faint" />
      <Line points={[page(10, 27), page(42, 27)]} tone="faint" />
      <Line points={[page(10, 33), page(30, 33)]} tone="faint" />
      <Line points={[page(10, 54), page(24, 54)]} />
      <Shape
        tone="tint"
        points={[
          page(31, 40),
          page(39, 40),
          page(43, 44),
          page(43, 52),
          page(39, 56),
          page(31, 56),
          page(27, 52),
          page(27, 44),
        ]}
      />
      <Line points={[page(31, 48), page(34, 51.5), page(39, 44.5)]} tone="accent" />
    </Scene>
  )
}
