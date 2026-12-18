'use client'

import { useEffect } from 'react'
import { rememberStudentName } from '@/lib/studentName'

/** Кабинет открыт — имя ученика попадает в шапку (и обновляется после смены ФИО в профиле). */
export function CabinetNameSync({ name }: { name: string }) {
  useEffect(() => rememberStudentName(name || null), [name])
  return null
}
