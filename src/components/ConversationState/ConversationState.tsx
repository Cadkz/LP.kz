import type { DefaultCellComponentProps } from 'payload'
import styles from './ConversationState.module.css'

/** Колонка «Состояние» в списке «Диалоги»: по-русски вместо open / handed-off. */
export function ConversationStateCell({ cellData }: DefaultCellComponentProps) {
  return cellData === 'handed-off' ? (
    <span className={styles.handed}>Передан менеджеру</span>
  ) : (
    <span className={styles.open}>Отвечал Лайни</span>
  )
}
