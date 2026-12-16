import { CircleAlert, Info } from 'lucide-react'
import type { ReactNode } from 'react'
import styles from './CabinetNote.module.css'

/** Пояснение в кабинете: почему что-то закрыто или что делать дальше. warning — важное. */
export function CabinetNote({ children, warning }: { children: ReactNode; warning?: boolean }) {
  const Icon = warning ? CircleAlert : Info
  return (
    <div className={warning ? `${styles.note} ${styles.warning}` : styles.note}>
      <Icon size={24} strokeWidth={1.75} aria-hidden className={styles.icon} />
      <div className={styles.text}>{children}</div>
    </div>
  )
}
