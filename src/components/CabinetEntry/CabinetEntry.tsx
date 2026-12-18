import type { ReactNode } from 'react'
import { PageIntro } from '../PageIntro/PageIntro'
import styles from './CabinetEntry.module.css'

type Props = {
  title: string
  lead?: string
  /** Под заголовком: что даёт кабинет или шаги регистрации. */
  about: ReactNode
  /** Форма входа или регистрации. */
  children: ReactNode
}

/**
 * Вход и регистрация (18.12.2026): от 960 px слева заголовок и что даёт кабинет, справа форма —
 * без пустой правой половины. На телефоне форма сразу под заголовком, пояснение — ниже.
 */
export function CabinetEntry({ title, lead, about, children }: Props) {
  return (
    <div className={styles.entry}>
      <div className={styles.intro}>
        <PageIntro title={title} lead={lead} />
      </div>
      <div className={styles.form}>{children}</div>
      <div className={styles.about}>{about}</div>
    </div>
  )
}
