import Image from 'next/image'
import { isAutodeskCourse } from '@/domain/autodesk.mjs'
import { cleanAbout } from '@/domain/courseAbout.mjs'
import { splitProgram } from '@/domain/courseProgram.mjs'
import type { CourseCard, getCourse, ProgramGroup } from '@/lib/catalog'
import type { CourseBlocks } from '@/lib/coursePage'
import { BackLink } from '../BackLink/BackLink'
import { CourseAudience } from '../CourseAudience/CourseAudience'
import { CourseCertificate } from '../CourseCertificate/CourseCertificate'
import { CourseConditions } from '../CourseConditions/CourseConditions'
import { CourseDescription } from '../CourseDescription/CourseDescription'
import { CourseFaq } from '../CourseFaq/CourseFaq'
import { CourseGroups } from '../CourseGroups/CourseGroups'
import { CourseHero } from '../CourseHero/CourseHero'
import { CourseLaunches } from '../CourseLaunches/CourseLaunches'
import { CourseMobileBar } from '../CourseMobileBar/CourseMobileBar'
import { CourseNav, type CourseNavItem } from '../CourseNav/CourseNav'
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

/** Разделы для оглавления — до шести (строка должна помещаться), только те, что есть у курса. */
function navItems(
  { trainers, card, groups }: Data,
  blocks: CourseBlocks,
  { about, program }: { about: boolean; program: boolean },
) {
  const dated = !card.recorded || groups.length > 0
  const items: (CourseNavItem | null)[] = [
    about ? { id: 'about', label: 'О курсе' } : null,
    program ? { id: 'program', label: 'Программа' } : null,
    dated ? { id: 'dates', label: groups.length ? 'Даты' : 'Когда старт' } : null,
    trainers.length ? { id: 'trainers', label: trainers.length > 1 ? 'Тренеры' : 'Тренер' } : null,
    blocks.reviews.length ? { id: 'reviews', label: 'Отзывы' } : null,
    blocks.faq.length ? { id: 'faq', label: 'Вопросы' } : null,
  ]
  return items.filter((item) => item !== null)
}

/**
 * Страница курса (порядок — дизайн-аудит 15.12.2026, docs/AUDIT-DESIGN.md): понять предложение →
 * проверить содержание → выбрать группу → убедиться в качестве → записаться. Сверху слева
 * название и факты, справа модель курса и под ней карточка записи. Ниже оглавление, «Чему научитесь», «Для кого», программа, о курсе, даты; карточка
 * записи едет рядом. Дальше — на всю ширину: тренер, как проходит обучение и сертификат, отзывы,
 * вопросы, похожие курсы. На телефоне модели нет, карточка записи — сразу под первым экраном, внизу
 * экрана — полоса с ценой. Выбранная группа общая для всех
 * частей (CourseGroups).
 */
export function CourseView({
  data,
  blocks,
  similar,
  nearest,
}: {
  data: Data
  blocks: CourseBlocks
  similar: CourseCard[]
  /** Дат нет — ближайшая группа по той же программе. */
  nearest: ProgramGroup | null
}) {
  const { doc, card, launches, trainers, topics, software, groups } = data
  const description = doc.description?.trim() ? doc.description : null
  const split = description ? splitProgram(description) : null
  // Повторы блоков выше и обрывки старого сайта — не показываем (аудит 25.12.2026, № 25).
  const shown = {
    audience: blocks.audience.length > 0,
    skills: blocks.skills.length > 0,
    duration: Boolean(card.duration),
  }
  const program = split && {
    ...split,
    intro: cleanAbout(split.intro, shown),
    lead: cleanAbout(split.lead, shown),
  }
  // Программы в тексте нет — описание одним блоком, без обрывков и повторов.
  const text = program ? '' : cleanAbout(description ?? '', shown)
  // Свой короткий текст курса главнее вступления со старого сайта (25.12.2026).
  const own = doc.about?.trim() || null
  const about = Boolean(
    blocks.audience.length || blocks.skills.length || own || program?.intro || text,
  )
  const running = launches.flatMap((launch) => (launch.state === 'running' ? [launch.period] : []))
  return (
    <PageShell>
      <CourseGroups groups={groups} initial={card.next?.id ?? null}>
        <div className={styles.layout}>
          <div className={styles.hero}>
            <CourseHero
              card={card}
              title={doc.title}
              lead={blocks.outcome ?? doc.summary ?? null}
              software={software}
              trainers={trainers}
              certificate={Boolean(blocks.certificate)}
              reviews={{ own: blocks.reviewsTotal, total: blocks.reviewsAll }}
            />
          </div>
          <div className={styles.main}>
            <CourseNav items={navItems(data, blocks, { about, program: Boolean(program) })} />
            {about && <div id="about" className={styles.anchor} />}
            <CourseSkills items={blocks.skills} />
            <CourseAudience items={blocks.audience} />
            {(description || own) && (
              <CourseDescription
                own={own}
                markup={text}
                program={program}
                pdf={<CourseProgramPdf course={card.slug} />}
              />
            )}
            {/* У курса в записи дат нет и не будет (аудит 25.12.2026, № 5). */}
            {(!card.recorded || groups.length > 0) && (
              <CourseLaunches
                running={running}
                course={card.slug}
                whatsapp={blocks.whatsapp}
                nearest={nearest}
                closed={card.closed}
              />
            )}
          </div>
          <div className={styles.aside}>
            <div className={styles.cover}>
              <Image
                src={card.image}
                alt=""
                fill
                quality={90}
                preload
                sizes="(min-width: 1200px) 600px, (min-width: 960px) 48vw, 10px"
              />
            </div>
            <div className={styles.buy}>
              <CourseConditions card={card} whatsapp={blocks.whatsapp} nearest={nearest} />
            </div>
          </div>
        </div>
        <div className={styles.wide}>
          <CourseTrainers trainers={trainers} />
          {(blocks.howItWorks.length > 0 || blocks.certificate) && (
            <div className={styles.pair}>
              <CourseSteps steps={blocks.howItWorks} />
              <CourseCertificate
                certificate={blocks.certificate}
                autodesk={isAutodeskCourse(
                  doc.title,
                  software.map((item) => item.title),
                )}
              />
            </div>
          )}
          <CourseReviews reviews={blocks.reviews} total={blocks.reviewsTotal} course={card.slug} />
          <CourseFaq
            items={blocks.faq}
            installment={{ possible: data.installmentPossible, recorded: card.recorded }}
          />
        </div>
        <CourseSimilar courses={similar} difference={card.difference} />
        <div className={styles.end}>
          <CourseTags topics={topics} software={software} />
          <BackLink href="/courses">Все курсы</BackLink>
        </div>
        <CourseMobileBar
          card={card}
          whatsapp={blocks.whatsapp}
          priceFrom={nearest?.price ?? null}
        />
        <CourseTracker course={card.slug} />
      </CourseGroups>
    </PageShell>
  )
}
