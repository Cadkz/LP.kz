import { Box, floor, Line } from './iso'
import { Scene } from './Scene'

/** Бонусы: модули копятся ступенями, красный — тот, которым оплатят следующий курс. */
export function BonusScene() {
  const column = (x: number, y: number, count: number, last?: boolean) =>
    Array.from({ length: count }, (_, i) => i * 7).map((z) => (
      <Box
        key={z}
        at={[x, y, z]}
        size={[20, 20, 6]}
        tone={last && z === (count - 1) * 7 ? 'accent' : 'plain'}
      />
    ))
  const top = floor(52, 0, 48)
  return (
    <Scene box="-19 -24 84 72">
      {column(0, 0, 2)}
      {column(26, 0, 4)}
      {column(52, 0, 7, true)}
      <Line
        points={[top(15, 3), top(5, 3), top(5, 17), top(15, 17), top(15, 9), top(5, 9)]}
        tone="accent"
      />
    </Scene>
  )
}
