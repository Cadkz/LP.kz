import { Award } from 'lucide-react'
import type { DiplomaView } from '@/lib/cabinet/data'
import { ButtonLink } from '../Button/Button'
import { PageIntro } from '../PageIntro/PageIntro'
import styles from './CabinetDiplomas.module.css'

/** Все сертификаты ученика: с курсов сайта и за прежнее обучение. */
export function CabinetDiplomas({ items }: { items: DiplomaView[] }) {
  return (
    <>
      <PageIntro title="Сертификаты" />
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.key} className={styles.item}>
            <div>
              <h2 className={styles.title}>{item.title}</h2>
              {item.note && <p className={styles.note}>{item.note}</p>}
            </div>
            {item.href ? (
              <ButtonLink href={item.href} variant="outline" download>
                <Award size={20} strokeWidth={1.75} aria-hidden />
                Скачать
              </ButtonLink>
            ) : (
              <p className={styles.note}>Файла на сайте нет</p>
            )}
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
