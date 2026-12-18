'use client'

import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { rememberStudentName } from '@/lib/studentName'
import { Button } from '../Button/Button'

/** «Выйти» из кабинета. После выхода страница открывается заново — уже со входом. */
export function CabinetExit() {
  const [busy, setBusy] = useState(false)
  async function exit() {
    setBusy(true)
    await fetch('/api/cabinet/logout', { method: 'POST' }).catch(() => undefined)
    rememberStudentName(null)
    window.location.assign('/cabinet')
  }
  return (
    <Button variant="outline" onClick={exit} disabled={busy}>
      <LogOut size={20} strokeWidth={1.75} aria-hidden />
      Выйти
    </Button>
  )
}
