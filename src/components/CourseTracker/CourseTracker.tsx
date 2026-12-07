'use client'

import { useEffect } from 'react'
import { trackCourse } from '@/lib/courseEvent'

/** Счётчик «открыли страницу курса» — раз за сеанс браузера. Ничего не показывает. */
export function CourseTracker({ course }: { course: string }) {
  useEffect(() => {
    trackCourse(course, 'view')
  }, [course])
  return null
}
