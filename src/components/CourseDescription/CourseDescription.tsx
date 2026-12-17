import type { ReactNode } from 'react'
import type { Program } from '@/domain/courseProgram.mjs'
import { BodyText } from '../BodyText/BodyText'
import { CourseProgram } from '../CourseProgram/CourseProgram'
import { CourseSection } from '../CourseSection/CourseSection'
import { FoldText } from '../FoldText/FoldText'

/** Длиннее — текст свёрнут до первых строк с кнопкой «Читать полностью». */
const LONG = 700

/**
 * Описание курса: сначала программа нумерованным списком модулей, затем вступление, цели и
 * требования блоком «Подробнее о курсе» (длинный текст свёрнут), остальное — текстом. Программа не разбивается на модули — текст целиком, как в админке.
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
  const about = [program.intro, program.lead].filter(Boolean).join('\n\n')
  return (
    <>
      <CourseProgram program={program} action={pdf} />
      {about && (
        <CourseSection id="intro" title="Подробнее о курсе">
          <FoldText long={about.length > LONG}>
            <BodyText markup={about} />
          </FoldText>
        </CourseSection>
      )}
      {program.outro && (
        <section aria-label="Дополнительно">
          <BodyText markup={program.outro} />
        </section>
      )}
    </>
  )
}
