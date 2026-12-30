'use client'

import { installmentAnswer } from '@/domain/installmentAnswer.mjs'
import { useCourseGroup } from '../CourseGroups/CourseGroups'

/** Ответ о рассрочке про этот курс и выбранную группу (аудит 28.12.2026, № 23). */
export function InstallmentAnswer({
  possible,
  recorded,
}: {
  possible: boolean
  recorded: boolean
}) {
  const { group } = useCourseGroup()
  return <>{installmentAnswer({ group, possible, recorded })}</>
}
