import { ButtonLink } from '../Button/Button'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import styles from './NotFoundView.module.css'

/** «Страница не найдена»: короткое объяснение и пути дальше. */
export function NotFoundView() {
  return (
    <PageShell>
      <PageIntro
        title="Страница не найдена"
        lead="Возможно, адрес изменился: сайт учебного центра обновляется. Загляните в каталог курсов или на главную."
      />
      <div className={styles.actions}>
        <ButtonLink href="/courses">Каталог курсов</ButtonLink>
        <ButtonLink href="/" variant="outline">
          На главную
        </ButtonLink>
      </div>
    </PageShell>
  )
}
