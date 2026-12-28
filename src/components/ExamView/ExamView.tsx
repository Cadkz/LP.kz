import type { CourseCard } from '@/lib/catalog'
import { BackLink } from '../BackLink/BackLink'
import { BodyText } from '../BodyText/BodyText'
import { ButtonLink } from '../Button/Button'
import { CourseTracker } from '../CourseTracker/CourseTracker'
import { WhatsappIcon } from '../icons/icons'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import styles from './ExamView.module.css'

/** Вопрос менеджеру с готовым текстом (src/domain/requestTopic.mjs). */
const VOUCHER_QUESTION = '/request?kind=question&topic=voucher'

/**
 * Ваучер на экзамен (аудит 28.12.2026, № 22): лежит в «Курсах», но это не курс — ни даты, ни группы, ни
 * «Готовим компьютер», ни сертификата после занятий. Цена и условия — текстом из админки, без изменений;
 * рядом — кнопка заявки. В корзину ваучер не кладём: его продаёт менеджер.
 */
export function ExamView({
  card,
  lead,
  markup,
  whatsapp,
}: {
  card: CourseCard
  lead: string | null
  /** Цена и условия — «Описание и программа» курса. */
  markup: string
  whatsapp: string | null
}) {
  return (
    <PageShell>
      <PageIntro title={card.shortTitle} lead={lead} />
      <div className={styles.layout}>
        <aside className={styles.box} aria-label="Ваучер на экзамен">
          <p className={styles.title}>Ваучер на экзамен</p>
          <p className={styles.note}>
            Это не курс: занятий и групп нет. Цена и условия — на этой странице.
          </p>
          <ButtonLink href={VOUCHER_QUESTION} block>
            Оставить заявку на ваучер
          </ButtonLink>
          {whatsapp && (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener"
              className={`${styles.whatsapp} touch-zone`}
            >
              <WhatsappIcon size={20} aria-hidden />
              Спросить в WhatsApp
            </a>
          )}
        </aside>
        <div className={styles.text}>
          <BodyText markup={markup} />
        </div>
      </div>
      <div className={styles.end}>
        <BackLink href="/certification">Сертификация Autodesk</BackLink>
      </div>
      <CourseTracker course={card.slug} />
    </PageShell>
  )
}
