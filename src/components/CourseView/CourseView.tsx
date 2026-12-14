import Image from 'next/image'
import type { CourseCard, getCourse } from '@/lib/catalog'
import type { CourseBlocks } from '@/lib/coursePage'
import { BackLink } from '../BackLink/BackLink'
import { CourseAudience } from '../CourseAudience/CourseAudience'
import { CourseCertificate } from '../CourseCertificate/CourseCertificate'
import { CourseConditions } from '../CourseConditions/CourseConditions'
import { CourseDescription } from '../CourseDescription/CourseDescription'
import { CourseFaq } from '../CourseFaq/CourseFaq'
import { CourseHero } from '../CourseHero/CourseHero'
import { CourseLaunches } from '../CourseLaunches/CourseLaunches'
import { CourseMobileBar } from '../CourseMobileBar/CourseMobileBar'
import { CourseProgramPdf } from '../CourseProgramPdf/CourseProgramPdf'
import { CourseReviews } from '../CourseReviews/CourseReviews'
import { CourseSimilar } from '../CourseSimilar/CourseSimilar'
import { CourseSkills } from '../CourseSkills/CourseSkills'
import { CourseSteps } from '../CourseSteps/CourseSteps'
import { CourseTags } from '../CourseTags/CourseTags'
import { CourseTracker } from '../CourseTracker/CourseTracker'
import { CourseTrainers } from '../CourseTrainers/CourseTrainers'
import { PageShell } from '../PageShell/PageShell'
import styles from './CourseView.module.css'

type Data = NonNullable<Awaited<ReturnType<typeof getCourse>>>

/**
 * Страница курса (шаблон «Товар» cad.kz, первый экран — по арт-дирекшну 08.12.2026). Слева
 * сверху вниз: первый экран (путь, название, результат, факты, тренер), обложка, «Для кого»,
 * «Чему научитесь», запуски с «Не подходит дата?», описание и программа, «Как проходит обучение»,
 * тренеры, сертификат, отзывы, вопросы. На телефоне обложки нет — сразу условия и цена
 * (мобильный аудит 08.12.2026). Справа — закреплённые «Условия обучения» с кнопкой и
 * WhatsApp; на телефоне — внизу экрана полоса со стартом и кнопкой. Под всем —
 * «Похожие курсы» на всю ширину.
 */
export function CourseView({
  data,
  blocks,
  similar,
}: {
  data: Data
  blocks: CourseBlocks
  similar: CourseCard[]
}) {
  const { doc, card, launches, trainers, topics, software, offer, reservePrice } = data
  return (
    <PageShell>
      <div className={styles.layout}>
        <div className={styles.hero}>
          <CourseHero
            card={card}
            title={doc.title}
            lead={blocks.outcome ?? doc.summary ?? null}
            software={software}
            trainers={trainers}
            certificate={Boolean(blocks.certificate)}
          />
        </div>
        <div className={styles.cover}>
          <Image
            src={card.image}
            alt=""
            fill
            quality={90}
            priority
            sizes="(min-width: 1200px) 792px, (min-width: 960px) 64vw, 92vw"
          />
        </div>
        <div className={styles.main}>
          <CourseAudience items={blocks.audience} />
          <CourseSkills items={blocks.skills} />
          <CourseLaunches launches={launches} course={card.slug} whatsapp={blocks.whatsapp} />
          <CourseDescription markup={doc.description} />
          {doc.description?.trim() && (
            <CourseProgramPdf course={card.slug} title={card.shortTitle} />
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
          <CourseConditions
            card={card}
            offer={offer}
            reservePrice={reservePrice}
            whatsapp={blocks.whatsapp}
          />
        </div>
      </div>
      <CourseSimilar courses={similar} />
      <CourseMobileBar card={card} offer={offer} whatsapp={blocks.whatsapp} />
      <CourseTracker course={card.slug} />
    </PageShell>
  )
}
