import { ButtonLink } from '../Button/Button'
import { Mascot } from '../Mascot/Mascot'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import { SearchBox } from '../SearchBox/SearchBox'
import styles from './NotFoundView.module.css'

/**
 * «Страница не найдена»: короткое объяснение, поиск по сайту (по старой ссылке чаще всего ищут
 * конкретный курс — аудит навигации 14.12.2026), пути дальше и Лайни справа (от 640 px).
 */
export function NotFoundView() {
  return (
    <PageShell>
      <div className={styles.layout}>
        <div className={styles.main}>
          <PageIntro
            title="Страница не найдена"
            lead="Возможно, адрес изменился: сайт учебного центра обновляется. Найдите курс по названию или загляните в каталог."
          />
          <div className={styles.search}>
            <SearchBox variant="hero" />
          </div>
          <div className={styles.actions}>
            <ButtonLink href="/courses">Каталог курсов</ButtonLink>
            <ButtonLink href="/schedule" variant="outline">
              Расписание
            </ButtonLink>
            <ButtonLink href="/" variant="outline">
              На главную
            </ButtonLink>
          </div>
        </div>
        <div className={styles.mascot}>
          <Mascot pose="not-found" size="lg" eager />
        </div>
      </div>
    </PageShell>
  )
}
