import Link from 'next/link'
import { shortCourseTitle } from '@/domain/courseTitle.mjs'
import { leaderText, trainerName } from '@/domain/trainerName.mjs'
import { type CourseCard, LEVEL_LABELS } from '@/lib/catalog'
import type { Trainer } from '../../../payload-types'
import { CourseFacts } from '../CourseFacts/CourseFacts'
import styles from './CourseHero.module.css'

type Item = { id: number; slug?: string | null; title: string }

type Props = {
  card: CourseCard
  /** Полное название курса (как в договоре и сертификате). */
  title: string
  lead: string | null
  software: Item[]
  trainers: Trainer[]
  /** Кто ведёт, если карточки тренера нет. */
  leader: string | null
  certificate: 'autodesk' | 'center' | null
  reviews: { own: number; total: number }
}

/**
 * Первый экран курса (арт-дирекшн 08.12.2026, «Пример первого экрана курса»): путь «Каталог / AutoCAD / С нуля», крупное короткое название, результат курса одной
 * строкой, факты (часы, сертификат; формат — у даты) и «Ваш тренер: … — опыт». Полное название
 * курса (уровень и «Autodesk» — только в пути над заголовком, аудит 15.12.2026), если в нём есть что-то кроме короткого, — мелкой строкой под заголовком («Онлайн курс
 * «…»» с тем же названием — нет: повтор заголовка, аудит 14.12.2026). Цена и запись — в
 * «Условиях обучения» справа.
 */
export function CourseHero(props: Props) {
  const { card, title, lead, software, trainers, leader, certificate, reviews } = props
  const program = software[0]
  const trainer = trainers[0]
  // Полное название, которое отличается от заголовка только словами «Онлайн курс» и кавычками, —
  // повтор: формат и так видно в фактах ниже.
  const repeats = shortCourseTitle(title, null) === card.shortTitle.trim()
  const fullTitle = title.trim() !== card.shortTitle.trim() && !repeats ? title : null
  return (
    <header className={styles.hero}>
      <nav aria-label="Где вы находитесь">
        <ol className={styles.path}>
          <li>
            <Link href="/courses" className="touch-zone">
              Каталог
            </Link>
          </li>
          {program?.slug && (
            <li>
              <Link href={`/courses?software=${program.slug}`} className="touch-zone">
                {program.title}
              </Link>
            </li>
          )}
          {card.level && <li>{LEVEL_LABELS[card.level]}</li>}
        </ol>
      </nav>
      <h1 className={styles.title}>{card.shortTitle}</h1>
      {fullTitle && <p className={styles.full}>{fullTitle}</p>}
      {lead && <p className={styles.lead}>{lead}</p>}
      <CourseFacts card={card} certificate={certificate} reviews={reviews} />
      {trainer?.slug && (
        <p className={styles.trainer}>
          {trainers.length > 1 ? 'Тренеры: ' : 'Ваш тренер: '}
          <Link href={`/trainers/${trainer.slug}`} className="touch-zone">
            {trainerName(trainer.title)}
          </Link>
          {trainers.length === 1 && trainer.experience?.trim()
            ? ` — ${trainer.experience.trim()}`
            : null}
          {trainers.length > 1 ? ` и ещё ${trainers.length - 1}` : null}
        </p>
      )}
      {!trainer && leader && <p className={styles.trainer}>{leaderText(leader)}</p>}
    </header>
  )
}
