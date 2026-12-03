import { ButtonLink } from '../Button/Button'
import styles from './BackLink.module.css'

/** Кнопка «назад к списку» под текстом страницы. */
export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <div className={styles.back}>
      <ButtonLink href={href} variant="outline">
        {children}
      </ButtonLink>
    </div>
  )
}
