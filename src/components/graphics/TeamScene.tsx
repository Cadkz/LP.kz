import { Line, Node, Workplace } from './iso'
import { Building, frameOnScreen } from './models'
import { Scene } from './Scene'

/** Обучение сотрудников: рабочие места вокруг общей модели, на каждом экране — она же. */
export function TeamScene({ dark }: { dark?: boolean }) {
  return (
    <Scene box="-106 -78 212 144" dark={dark}>
      <Line
        points={[
          [-62, 17, 0],
          [-6, 17, 0],
        ]}
      />
      <Line
        points={[
          [17, -62, 0],
          [17, -6, 0],
        ]}
      />
      <Workplace x={-94} y={8} facing="left" screen={frameOnScreen} />
      <Workplace x={8} y={-94} facing="right" screen={frameOnScreen} />
      <Node x={-34} y={17} />
      <Node x={17} y={-34} />
      <Building x={0} y={0} />
      <Line
        points={[
          [17, 40, 0],
          [17, 74, 0],
        ]}
      />
      <Line
        points={[
          [40, 17, 0],
          [74, 17, 0],
        ]}
      />
      <Node x={17} y={54} />
      <Node x={54} y={17} />
      <Workplace x={2} y={74} facing="left" screen={frameOnScreen} />
      <Workplace x={74} y={2} facing="right" screen={frameOnScreen} />
    </Scene>
  )
}
