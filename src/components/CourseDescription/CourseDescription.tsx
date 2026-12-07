import { splitProgram } from '@/domain/courseProgram.mjs'
import { BodyText } from '../BodyText/BodyText'
import { CourseProgram } from '../CourseProgram/CourseProgram'
import styles from './CourseDescription.module.css'

/**
 * Описание курса: вступление текстом, программа — нумерованным списком модулей, остальное — текстом.
 * Если программа не разбивается на модули, текст целиком, как в админке.
 */
export function CourseDescription({ markup }: { markup: string | null | undefined }) {
  if (!markup?.trim()) return null
  const program = splitProgram(markup)
  if (!program)
    return (
      <section className={styles.text} aria-label="Описание и программа">
        <BodyText markup={markup} />
      </section>
    )
  return (
    <>
      {program.intro && (
        <section className={styles.text} aria-label="О курсе">
          <BodyText markup={program.intro} />
        </section>
      )}
      <CourseProgram program={program} />
      {program.outro && (
        <section className={styles.text} aria-label="Дополнительно">
          <BodyText markup={program.outro} />
        </section>
      )}
    </>
  )
}
