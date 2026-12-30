import { Box, floor, Line, Node, rect, Shape, Workplace } from './iso'
import { House, houseOnScreen } from './models'
import { Scene } from './Scene'

/** Как проходит обучение: экран тренера → модель → своё задание, по одной линии. */
export function PracticeScene() {
  const task = floor(52, -74, 2)
  return (
    <Scene box="-113 -39 266 87">
      <Line
        points={[
          [-34, 60, 0],
          [18, 60, 0],
          [18, 40, 0],
        ]}
      />
      <Line
        points={[
          [50, 16, 0],
          [70, 16, 0],
          [70, -18, 0],
        ]}
      />
      <Workplace x={-52} y={44} facing="right" screen={houseOnScreen()} />
      <Node x={18} y={60} />
      <Box at={[0, -8, 0]} size={[50, 46, 3]} />
      <House x={8} y={1} z={3} />
      <Node x={70} y={16} />
      <Box at={[48, -82, 0]} size={[44, 60, 2]} />
      <Line points={[task(2, 0), task(28, 0)]} />
      <Line points={[task(12, 12), task(34, 12)]} tone="faint" />
      <Line points={[task(12, 25), task(34, 25)]} tone="faint" />
      <Line points={[task(12, 38), task(34, 38)]} tone="faint" />
      <Shape points={rect(task, 2, 9, 6, 6)} tone="solid" />
      <Shape points={rect(task, 2, 22, 6, 6)} />
      <Shape points={rect(task, 2, 35, 6, 6)} />
    </Scene>
  )
}
