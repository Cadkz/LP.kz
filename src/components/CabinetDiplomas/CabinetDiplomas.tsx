import { Download } from 'lucide-react'
import type { DiplomaView } from '@/lib/cabinet/data'
import { ButtonLink } from '../Button/Button'
import { PageIntro } from '../PageIntro/PageIntro'
import styles from './CabinetDiplomas.module.css'

/** Лист сертификата, нарисованный стилями: курс крупно, красная черта, строки подписи. */
function Sheet({ title }: { title: string }) {
  return (
    <div className={styles.sheet} aria-hidden>
      <div className={styles.paper}>
        <span className={styles.mark} />
        <span className={styles.kind}>Сертификат</span>
        <span className={styles.course}>{title}</span>
        <span className={styles.lines}>
          <span />
          <span />
        </span>
      </div>
    </div>
  )
}

/** Все сертификаты ученика (18.12.2026): плитками-листами, с курсов сайта и за прежнее обучение. */
export function CabinetDiplomas({ items }: { items: DiplomaView[] }) {
  return (
    <>
      <PageIntro title="Сертификаты" />
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.key} className={styles.item}>
            <Sheet title={item.title} />
            <div className={styles.body}>
              <h2 className={styles.title}>{item.title}</h2>
              {item.note && <p className={styles.note}>{item.note}</p>}
              <div className={styles.action}>
                {item.href ? (
                  <ButtonLink href={item.href} variant="outline" download block>
                    <Download size={20} strokeWidth={1.75} aria-hidden />
                    Скачать PDF
                  </ButtonLink>
                ) : (
                  <p className={styles.note}>Файла на сайте нет</p>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      <p className={styles.after}>
        <ButtonLink href="/cabinet/help?about=certificate" variant="text">
          Нашли ошибку в сертификате?
        </ButtonLink>
      </p>
    </>
  )
}
