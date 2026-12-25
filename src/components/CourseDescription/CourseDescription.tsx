import type { ReactNode } from 'react'
import type { Program } from '@/domain/courseProgram.mjs'
import { bodyContent } from '@/lib/body'
import { BodyText } from '../BodyText/BodyText'
import { CourseProgram } from '../CourseProgram/CourseProgram'
import { CourseSection } from '../CourseSection/CourseSection'
import { FoldText } from '../FoldText/FoldText'

/** Длиннее — текст свёрнут до первых строк с кнопкой «Читать полностью». */
const LONG = 700

/**
 * Описание курса: сначала программа карточками, затем вступление, цели и
 * требования блоком «Подробнее о курсе» (длинный текст свёрнут), остальное — текстом. Программы в тексте нет — только «Подробнее о курсе».
 * own — поле «Подробнее о курсе» (25.12.2026): показываем его вместо вступления, целиком.
 * pdf — «Скачать PDF» у заголовка программы.
 */
/** После программы осталось что показать: текст или картинка, которая есть в «Медиа». */
async function hasContent(markup: string) {
  const { blocks, pictures } = await bodyContent(markup)
  return pictures.size > 0 || blocks.some((block) => !['image', 'gallery'].includes(block.type))
}

export async function CourseDescription({
  own,
  markup,
  program,
  pdf,
}: {
  own: string | null
  markup: string
  program: Program | null
  pdf: ReactNode
}) {
  if (!program)
    return own || markup ? (
      <CourseSection id="intro" title="Подробнее о курсе" action={pdf}>
        <BodyText markup={own ?? markup} />
      </CourseSection>
    ) : null
  const about = own ?? [program.intro, program.lead].filter(Boolean).join('\n\n')
  return (
    <>
      <CourseProgram program={program} action={pdf} />
      {about && (
        <CourseSection id="intro" title="Подробнее о курсе">
          <FoldText long={!own && about.length > LONG}>
            <BodyText markup={about} />
          </FoldText>
        </CourseSection>
      )}
      {program.outro && (await hasContent(program.outro)) && (
        <section aria-label="Дополнительно">
          <BodyText markup={program.outro} />
        </section>
      )}
    </>
  )
}
