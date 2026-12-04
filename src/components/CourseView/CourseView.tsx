import Image from 'next/image'
import { coverSrc } from '@/domain/courseCover.mjs'
import type { getCourse } from '@/lib/catalog'
import type { CourseBlocks } from '@/lib/coursePage'
import { BackLink } from '../BackLink/BackLink'
import { BodyText } from '../BodyText/BodyText'
import { CourseAudience } from '../CourseAudience/CourseAudience'
import { CourseCertificate } from '../CourseCertificate/CourseCertificate'
import { CourseConditions } from '../CourseConditions/CourseConditions'
import { CourseFacts } from '../CourseFacts/CourseFacts'
import { CourseFaq } from '../CourseFaq/CourseFaq'
import { CourseLaunches } from '../CourseLaunches/CourseLaunches'
import { CourseMobileBar } from '../CourseMobileBar/CourseMobileBar'
import { CourseReviews } from '../CourseReviews/CourseReviews'
import { CourseSkills } from '../CourseSkills/CourseSkills'
import { CourseSteps } from '../CourseSteps/CourseSteps'
import { CourseTags } from '../CourseTags/CourseTags'
import { CourseTrainers } from '../CourseTrainers/CourseTrainers'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import styles from './CourseView.module.css'

type Data = NonNullable<Awaited<ReturnType<typeof getCourse>>>

/**
 * Страница курса (шаблон «Товар» cad.kz). Слева сверху вниз: обложка, факты, «Для кого»,
 * «Чему научитесь», запуски с «Не подходит дата?», описание и программа, «Как проходит обучение»,
 * тренеры, сертификат, отзывы, вопросы. Справа — закреплённые «Условия обучения» с кнопкой и
 * WhatsApp; на телефоне вместо них внизу экрана — полоса с ценой и кнопкой.
 */
export function CourseView({ data, blocks }: { data: Data; blocks: CourseBlocks }) {
  const { doc, card, launches, trainers, topics, software, installment } = data
  return (
    <PageShell>
      <PageIntro title={doc.title} lead={blocks.outcome ?? doc.summary} />
      <div className={styles.layout}>
        <div className={styles.cover}>
          <Image
            src={coverSrc(card.cover)}
            alt=""
            fill
            priority
            sizes="(min-width: 1200px) 792px, (min-width: 960px) 64vw, 92vw"
          />
        </div>
        <div className={styles.main}>
          <CourseFacts card={card} certificate={Boolean(blocks.certificate)} />
          <CourseAudience items={blocks.audience} />
          <CourseSkills items={blocks.skills} />
          <CourseLaunches launches={launches} course={card.slug} whatsapp={blocks.whatsapp} />
          {doc.description?.trim() && (
            <section className={styles.description} aria-label="Описание и программа">
              <BodyText markup={doc.description} />
            </section>
          )}
          <CourseSteps steps={blocks.howItWorks} />
          <CourseTrainers trainers={trainers} />
          <CourseCertificate certificate={blocks.certificate} />
          <CourseReviews reviews={blocks.reviews} total={blocks.reviewsTotal} />
          <CourseFaq items={blocks.faq} />
          <CourseTags topics={topics} software={software} />
          <BackLink href="/courses">Все курсы</BackLink>
        </div>
        <div className={styles.aside}>
          <CourseConditions card={card} installment={installment} whatsapp={blocks.whatsapp} />
        </div>
      </div>
      <CourseMobileBar card={card} monthly={installment?.monthly ?? null} />
    </PageShell>
  )
}
