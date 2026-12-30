import type { ReactNode } from 'react'
import g from './Graphic.module.css'

/**
 * Крупные иллюстрации «Линия практики» (30.12.2026): та же изометрия, что у серых моделей на обложках, и
 * одна красная деталь. Рисунок смысла не добавляет — всё сказано текстом рядом, поэтому скрыт от
 * скринридера. На всегда тёмной полосе — dark.
 */
export function Scene({
  box,
  dark,
  children,
}: {
  box: string
  dark?: boolean
  children: ReactNode
}) {
  return (
    <svg
      viewBox={box}
      className={dark ? `${g.scene} ${g.onDark}` : g.scene}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}
