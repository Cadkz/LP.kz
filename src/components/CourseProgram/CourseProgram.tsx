import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Program } from '@/domain/courseProgram.mjs'
import { programSize, splitTopic, topicsPreview } from '@/domain/programTopics.mjs'
import { CourseSection } from '../CourseSection/CourseSection'
import { ProgramTopics, TopicText } from '../ProgramTopics/ProgramTopics'
import styles from './CourseProgram.module.css'

type Module = Program['modules'][number]

/** Сколько разделов видно сразу; остальные — под «Вся программа» (мобильный аудит 08.12.2026). */
const FIRST = 5
/** В программе одним списком — шесть строк в две колонки. */
const FIRST_FLAT = 12
/** Темы длиннее (в среднем, знаков) — одной колонкой. */
const WIDE = 90

function Heading({ module }: { module: Module }) {
  const preview = module.body ? topicsPreview(module.body) : ''
  return (
    <>
      <span className={styles.number} aria-hidden>
        {module.number}
      </span>
      <span className={styles.heading}>
        <span className={styles.title}>{module.title}</span>
        {module.subtitle && <span className={styles.subtitle}>{module.subtitle}</span>}
        {preview && <span className={styles.preview}>{preview}</span>}
      </span>
    </>
  )
}

/** Раздел — карточка: закрыта — о чём он одной строкой, открыта — темы в две колонки. */
function ModuleCard({ module, open }: { module: Module; open: boolean }) {
  if (!module.body)
    return (
      <div className={`${styles.card} ${styles.summary} ${styles.static}`}>
        <Heading module={module} />
      </div>
    )
  return (
    <details className={styles.card} open={open}>
      <summary className={styles.summary}>
        <Heading module={module} />
        <ChevronDown size={20} strokeWidth={1.75} aria-hidden className={styles.chevron} />
      </summary>
      <div className={styles.body}>
        <ProgramTopics body={module.body} />
      </div>
    </details>
  )
}

/** Программа без разделов: темы одним списком с номерами. */
function FlatList({ modules, wide }: { modules: Module[]; wide: boolean }) {
  return (
    <ol className={wide ? `${styles.flat} ${styles.wide}` : styles.flat}>
      {modules.map((module) => (
        <li key={`${module.number}-${module.title}`} className={styles.topic}>
          <span className={styles.index} aria-hidden>
            {module.number}
          </span>
          <div className={styles.topicText}>
            <TopicText topic={splitTopic(module.title)} />
            {module.body && <ProgramTopics body={module.body} />}
          </div>
        </li>
      ))}
    </ol>
  )
}

/**
 * Программа курса карточками (владелец 25.12.2026: прежний список с линиями и сплошной текст —
 * «просто жуть»): номер на плашке, название раздела, о чём он — одной строкой; по нажатию плавно
 * раскрываются темы (details, без скриптов). Первый раздел открыт, видны первые 5, остальные — кнопкой.
 * Рядом с заголовком — «6 разделов · 61 тема». Разделов в программе нет — темы одной карточкой в две
 * колонки.
 */
export function CourseProgram({ program, action }: { program: Program; action?: ReactNode }) {
  const { modules, flat } = program
  const firstOpen = modules.findIndex((module) => module.body)
  const wide = modules.reduce((sum, module) => sum + module.title.length, 0) > modules.length * WIDE
  // Хвост прячем, только если он не из одного раздела (кнопка «ещё 1» длиннее самого раздела).
  const first = flat ? FIRST_FLAT : FIRST
  const cut = modules.length > first + 1 ? first : modules.length
  const list = (part: Module[], offset: number) =>
    flat ? (
      <FlatList modules={part} wide={wide} />
    ) : (
      <ol className={styles.list}>
        {part.map((module, i) => (
          <li key={`${module.number}-${module.title}`}>
            <ModuleCard module={module} open={i + offset === firstOpen} />
          </li>
        ))}
      </ol>
    )
  const tail = modules.slice(cut)
  return (
    <CourseSection id="program" title={program.title} action={action}>
      <p className={styles.size}>{programSize(program)}</p>
      {list(modules.slice(0, cut), 0)}
      {tail.length > 0 && (
        <details className={styles.rest}>
          <summary className={styles.restSummary}>
            <span className={styles.restOpen}>Вся программа, ещё {tail.length}</span>
            <span className={styles.restClose}>Свернуть программу</span>
            <ChevronDown size={20} strokeWidth={1.75} aria-hidden className={styles.chevron} />
          </summary>
          {list(tail, cut)}
        </details>
      )}
    </CourseSection>
  )
}
