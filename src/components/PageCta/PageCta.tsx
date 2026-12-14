import { ButtonLink } from '../Button/Button'
import styles from './PageCta.module.css'

export type PageCtaData = {
  title: string
  text: string
  /** Первая — красная, остальные — белые с рамкой. */
  links: { label: string; href: string }[]
}

/**
 * Плашка с действием в конце текстовой страницы («О центре», «Сертификация»): страница больше не
 * тупик — из неё сразу в каталог, заявку или вопрос (аудит навигации 14.12.2026).
 */
export function PageCta({ title, text, links }: PageCtaData) {
  return (
    <aside className={styles.cta} aria-label={title}>
      <div className={styles.text}>
        <p className={styles.title}>{title}</p>
        <p className={styles.lead}>{text}</p>
      </div>
      <div className={styles.actions}>
        {links.map((link, i) => (
          <ButtonLink key={link.href} href={link.href} variant={i === 0 ? 'primary' : 'outline'}>
            {link.label}
          </ButtonLink>
        ))}
      </div>
    </aside>
  )
}
