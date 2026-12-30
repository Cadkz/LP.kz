'use client'

import { stepText } from '@/domain/stepText.mjs'
import type { Step } from '@/lib/coursePage'
import { useCourseGroup } from '../CourseGroups/CourseGroups'

/** Текст шага про выбранную группу: онлайн или очно (аудит 28.12.2026, № 24). */
export function StepText({ step }: { step: Step }) {
  const { group, groups } = useCourseGroup()
  // В обёртке, а не голой строкой: неразрывные пробелы ставит src/lib/jsx.
  return <>{stepText({ text: step.text, offline: step.offline ?? null }, group, groups)}</>
}
