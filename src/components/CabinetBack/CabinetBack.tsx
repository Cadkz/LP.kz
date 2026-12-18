import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import styles from './CabinetBack.module.css'

/** «← Мои курсы» над заголовком: путь назад виден сразу, а не под длинным списком уроков. */
export function CabinetBack({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className={styles.back}>
      <ArrowLeft size={16} strokeWidth={1.75} aria-hidden />
      {children}
    </Link>
  )
}
