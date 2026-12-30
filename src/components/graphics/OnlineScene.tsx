import { Box, floor, Line, rect, Shape, wallLeft } from './iso'
import { houseOnScreen } from './models'
import { Scene } from './Scene'

/** Онлайн: своё рабочее место — на экране занятие, рядом окно тренера. */
export function OnlineScene() {
  const screen = wallLeft(6, 8, 62)
  return (
    <Scene box="-66 -58 156 107">
      <Line
        points={[
          [62, 0, 0],
          [62, 0, 22],
        ]}
      />
      <Line
        points={[
          [0, 34, 0],
          [0, 34, 22],
        ]}
      />
      <Box at={[0, 0, 22]} size={[62, 34, 2.5]} />
      <Line
        points={[
          [62, 34, 0],
          [62, 34, 22],
        ]}
      />
      <Box at={[25, 4, 24.5]} size={[10, 5, 7]} />
      <Box at={[6, 5, 31]} size={[48, 3, 31]} />
      <Shape points={rect(screen, 3, 3, 27, 25)} />
      <Shape points={rect(screen, 33, 3, 12, 11)} />
      <Line points={[screen(36, 14), screen(36, 11), screen(42, 11), screen(42, 14)]} />
      <Shape points={rect(screen, 37.2, 6, 3.6, 3.4)} />
      <Shape points={rect(screen, 33, 17, 12, 11)} />
      <Line points={[screen(35.5, 20.5), screen(42.5, 20.5)]} tone="faint" />
      <Line points={[screen(35.5, 24), screen(40, 24)]} tone="faint" />
      {houseOnScreen(1.35)((u, v) => screen(u + 2, v + 5))}
      <Shape points={rect(floor(12, 18, 24.5), 0, 0, 28, 8)} />
      <Shape points={rect(floor(46, 18, 24.5), 0, 0, 6, 8)} />
    </Scene>
  )
}
