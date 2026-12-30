import { Box, rect, Shape, Workplace, wallLeft } from './iso'
import { blankScreen, houseOnScreen } from './models'
import { Scene } from './Scene'

/** Очно: учебный класс — экран тренера на стене и столы с компьютерами. */
export function ClassroomScene() {
  const board = wallLeft(0, 2, 62)
  return (
    <Scene box="-98 -64 212 147">
      <Box at={[0, 0, 0]} size={[92, 2, 62]} />
      <Shape points={rect(board, 20, 8, 52, 32)} />
      {houseOnScreen(1.9)((u, v) => board(u + 25, v + 10))}
      <Workplace x={6} y={24} facing="left" screen={blankScreen} />
      <Workplace x={54} y={24} facing="left" screen={blankScreen} />
      <Workplace x={6} y={62} facing="left" screen={blankScreen} />
      <Workplace x={54} y={62} facing="left" screen={blankScreen} />
    </Scene>
  )
}
