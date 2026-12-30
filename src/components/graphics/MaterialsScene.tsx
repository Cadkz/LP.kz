import { Box, floor, Line, Shape } from './iso'
import { PlanLines } from './models'
import { Scene } from './Scene'

/** Учебные материалы: альбомы чертежей, лист с планом и красный карандаш — для пустой корзины. */
export function MaterialsScene() {
  const sheet = floor(6, 4, 19)
  return (
    <Scene box="-47 -19 110 82">
      <Box at={[0, 0, 0]} size={[70, 52, 8]} />
      <Line
        points={[
          [0, 52, 4],
          [70, 52, 4],
          [70, 0, 4],
        ]}
        tone="faint"
      />
      <Box at={[4, 2, 8]} size={[62, 46, 8]} />
      <Line
        points={[
          [4, 48, 12],
          [66, 48, 12],
          [66, 2, 12],
        ]}
        tone="faint"
      />
      <Box at={[2, 0, 16]} size={[62, 44, 2]} />
      <PlanLines plane={(u, v) => sheet(u * 0.8, v * 0.8)} />
      <Box at={[12, 39, 18]} size={[34, 3, 3]} tone="accent" />
      <Shape
        points={[
          [46, 39, 18],
          [46, 42, 18],
          [53, 40.5, 18.5],
        ]}
      />
    </Scene>
  )
}
