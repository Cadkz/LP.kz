'use client'

import { useEffect } from 'react'
import { rememberStudentName, rememberStudentPhoto } from '@/lib/studentName'

/** Кабинет открыт — имя и фото ученика попадают в шапку (и обновляются после смены в профиле). */
export function CabinetNameSync({ name, photo }: { name: string; photo: string | null }) {
  useEffect(() => rememberStudentName(name || null), [name])
  useEffect(() => rememberStudentPhoto(photo), [photo])
  return null
}
