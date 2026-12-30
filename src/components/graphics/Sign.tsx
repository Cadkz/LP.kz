import g from './Graphic.module.css'
import { SIGNS, type SignName } from './signs'

/**
 * Фирменная пиктограмма. Размер — `--sign-size` (40 → 52 px, где нужен другой — задаёт блок).
 * Название рядом говорит то же словами, поэтому от скринридера она скрыта.
 */
export function Sign({ name, className }: { name: SignName; className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className ? `${g.sign} ${className}` : g.sign}
      aria-hidden="true"
      focusable="false"
    >
      {SIGNS[name]}
    </svg>
  )
}
