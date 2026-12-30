import Link from 'next/link'
import styles from './Clients.module.css'

/** Сколько организаций назвать в короткой строке. */
const SHORT = 3

/** «У нас учились» (центр, 30.12.2026): организации словами, без логотипов — список на «Компаниям». */
export function Clients({ clients }: { clients: string[] }) {
  return (
    <ul className={styles.list}>
      {clients.map((client) => (
        <li key={client} className={styles.item}>
          {client}
        </li>
      ))}
    </ul>
  )
}

/** То же одной строкой — на главной (тёмный блок, `dark`) и «О центре». */
export function ClientsLine({
  clients,
  dark = false,
  label = true,
}: {
  clients: string[]
  dark?: boolean
  /** «У нас учились сотрудники:» — выключить, когда это сказано в заголовке рядом. */
  label?: boolean
}) {
  if (!clients.length) return null
  return (
    <p className={dark ? `${styles.line} ${styles.dark}` : styles.line}>
      {label && 'У нас учились сотрудники: '}
      {clients.slice(0, SHORT).join(', ')}
      {clients.length > SHORT && (
        <>
          {' '}
          и <Link href="/companies#clients">другие организации</Link>
        </>
      )}
      .
    </p>
  )
}
