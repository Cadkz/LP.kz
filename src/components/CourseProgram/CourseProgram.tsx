import { ChevronDown } from 'lucide-react'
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
 */
export function CourseProgram({ program }: { program: Program }) {
  const firstOpen = program.modules.findIndex((module) => module.body)
  return (
    <CourseSection id="program" title={program.title}>
      {program.lead && <BodyText markup={program.lead} />}
      {program.flat ? (
        <ol className={styles.flat}>
          {program.modules.map((module) => (
            <li key={`${module.number}-${module.title}`} className={styles.flatItem}>
              <Heading module={module} />
              {module.body && (
                <div className={styles.flatBody}>
                  <BodyText markup={module.body} />
                </div>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <ol className={styles.list}>
          {program.modules.map((module, index) => (
            <li key={`${module.number}-${module.title}`}>
              {module.body ? (
                <details className={styles.module} open={index === firstOpen}>
                  <summary className={styles.summary}>
                    <Heading module={module} />
                    {module.topics > 0 && (
                      <span className={styles.topics}>{topicsLabel(module.topics)}</span>
                    )}
                    <ChevronDown
                      size={20}
                      strokeWidth={1.75}
                      aria-hidden
                      className={styles.chevron}
                    />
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
          ))}
        </ol>
      )}
    </CourseSection>
  )
}
