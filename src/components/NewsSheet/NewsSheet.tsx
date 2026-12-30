import { newsSign } from '@/domain/signNames.mjs'
import g from '../graphics/Graphic.module.css'
import { Sign } from '../graphics/Sign'
import styles from './NewsSheet.module.css'

/**
 * Обложка новости без картинки (30.12.2026): пиктограмма темы на инженерной сетке и угловая рамка с красным
 * отрезком. Тема словами — рядом, в карточке, поэтому обложка только украшение.
 */
export function NewsSheet({ topic }: { topic: string }) {
  return (
    <span className={`${styles.sheet} ${g.onDark}`} aria-hidden="true">
      <Sign name={newsSign(topic)} />
    </span>
  )
}
