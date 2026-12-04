import { ChevronDown } from 'lucide-react'
import { type Program, topicsLabel } from '@/domain/courseProgram.mjs'
import { BodyText } from '../BodyText/BodyText'
import { CourseSection } from '../CourseSection/CourseSection'
import styles from './CourseProgram.module.css'

/**
 * Программа курса карточками: номер, название модуля, число тем; по нажатию карточка плавно
 * раскрывается (details, без скриптов; анимация — где браузер умеет, иначе открывается сразу).
 * Первый модуль открыт: видно, что внутри.
 */
export function CourseProgram({ program }: { program: Program }) {
  return (
    <CourseSection id="program" title={program.title}>
      {program.lead && <BodyText markup={program.lead} />}
      <ol className={styles.list}>
        {program.modules.map((module, index) => (
          <li key={`${module.number}-${module.title}`}>
            <details className={styles.module} open={index === 0}>
              <summary className={styles.summary}>
                <span className={styles.number} aria-hidden>
                  {module.number}
                </span>
                <span className={styles.heading}>
                  <span className={styles.title}>{module.title}</span>
                  {module.subtitle && <span className={styles.subtitle}>{module.subtitle}</span>}
                </span>
                {module.topics > 0 && (
                  <span className={styles.topics}>{topicsLabel(module.topics)}</span>
                )}
                <ChevronDown size={20} strokeWidth={1.75} aria-hidden className={styles.chevron} />
              </summary>
              <div className={styles.body}>
                <BodyText markup={module.body} />
              </div>
            </details>
          </li>
        ))}
      </ol>
    </CourseSection>
  )
}
