import type { ReactNode } from 'react'
import type { Program } from '@/domain/courseProgram.mjs'
import { BodyText } from '../BodyText/BodyText'
import { CourseProgram } from '../CourseProgram/CourseProgram'
import { CourseSection } from '../CourseSection/CourseSection'

/**
 * Описание курса: вступление — блоком «О курсе», программа — нумерованным списком модулей,
 * остальное — текстом. Программа не разбивается на модули — текст целиком, как в админке.
 * pdf — «Скачать PDF» у заголовка программы.
 */
export function CourseDescription({
  markup,
  program,
  pdf,
}: {
  markup: string
  program: Program | null
  pdf: ReactNode
}) {
  if (!program)
    return (
      <CourseSection id="program" title="О курсе и программа" action={pdf}>
        <BodyText markup={markup} />
      </CourseSection>
    )
  return (
    <>
      {program.intro && (
        <CourseSection id="intro" title="О курсе">
          <BodyText markup={program.intro} />
        </CourseSection>
      )}
      <CourseProgram program={program} action={pdf} />
      {program.outro && (
        <section aria-label="Дополнительно">
          <BodyText markup={program.outro} />
        </section>
      )}
    </>
  )
}
