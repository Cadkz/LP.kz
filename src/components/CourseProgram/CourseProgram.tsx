import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { type Program, topicsLabel } from '@/domain/courseProgram.mjs'
import { BodyText } from '../BodyText/BodyText'
import { CourseSection } from '../CourseSection/CourseSection'
import styles from './CourseProgram.module.css'

type Module = Program['modules'][number]

function Heading({ module }: { module: Module }) {
  return (
    <>
      <span className={styles.number} aria-hidden>
        {module.number}
      </span>
      <span className={styles.heading}>
        <span className={styles.title}>{module.title}</span>
        {module.subtitle && <span className={styles.subtitle}>{module.subtitle}</span>}
        {module.body && module.topics > 0 && (
          <span className={styles.topicsBelow}>{topicsLabel(module.topics)}</span>
        )}
      </span>
    </>
  )
}

/**
 * Программа курса нумерованным списком с тонкими линиями, без карточек (дизайн-аудит 07.12.2026):
 * номер, название модуля, число тем; по нажатию модуль плавно раскрывается (details, без скриптов;
 * анимация — где браузер умеет, иначе открывается сразу). Первый модуль открыт. Модуль без
 * содержимого — строка без раскрытия. Все модули пустые (каждая тема — свой заголовок) —
 * компактный нумерованный список в две колонки, редкое содержимое пункта — мелко под ним.
 * Видны первые 5 модулей, остальные — кнопкой «Показать все модули» (мобильный аудит 08.12.2026).
 */
/** Сколько модулей видно сразу; остальные — под «Показать все модули» (мобильный аудит 08.12.2026). */
const FIRST = 5
/** В компактном списке тем — шесть строк в две колонки. */
const FIRST_FLAT = 12

export function CourseProgram({ program, action }: { program: Program; action?: ReactNode }) {
  const firstOpen = program.modules.findIndex((module) => module.body)
  const flatItem = (module: Module) => (
    <li key={`${module.number}-${module.title}`} className={styles.flatItem}>
      <Heading module={module} />
      {module.body && (
        <div className={styles.flatBody}>
          <BodyText markup={module.body} />
        </div>
      )}
    </li>
  )
  const item = (module: Module, index: number) => (
    <li key={`${module.number}-${module.title}`}>
      {module.body ? (
        <details className={styles.module} open={index === firstOpen}>
          <summary className={styles.summary}>
            <Heading module={module} />
            {module.topics > 0 && (
              <span className={styles.topics}>{topicsLabel(module.topics)}</span>
            )}
            <ChevronDown size={20} strokeWidth={1.75} aria-hidden className={styles.chevron} />
          </summary>
          <div className={styles.body}>
            <BodyText markup={module.body} />
          </div>
        </details>
      ) : (
        <div className={`${styles.module} ${styles.summary} ${styles.static}`}>
          <Heading module={module} />
        </div>
      )}
    </li>
  )
  // Хвост прячем, только если он не из одного модуля (кнопка «ещё 1» длиннее самого модуля).
  const first = program.flat ? FIRST_FLAT : FIRST
  const cut = program.modules.length > first + 1 ? first : program.modules.length
  const head = program.modules.slice(0, cut)
  const tail = program.modules.slice(cut)
  const list = (modules: Module[], offset: number) =>
    program.flat ? (
      <ol className={styles.flat}>{modules.map(flatItem)}</ol>
    ) : (
      <ol className={styles.list}>{modules.map((module, i) => item(module, i + offset))}</ol>
    )
  return (
    <CourseSection id="program" title={program.title} action={action}>
      {list(head, 0)}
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
