'use client'

import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { forgetCartMemory } from '@/lib/cartMemory'
import { forgetOrders } from '@/lib/cartOrders'
import { rememberStudentName, rememberStudentPhoto } from '@/lib/studentName'
import { Button } from '../Button/Button'

/**
 * «Выйти» из кабинета. После выхода страница открывается заново — уже со входом. В колонке
 * кабинета — тихой ссылкой (`quiet`), в регистрации — обычной кнопкой.
 */
export function CabinetExit({ quiet }: { quiet?: boolean }) {
  const [busy, setBusy] = useState(false)
  async function exit() {
    setBusy(true)
    await fetch('/api/cabinet/logout', { method: 'POST' }).catch(() => undefined)
    rememberStudentName(null)
    rememberStudentPhoto(null)
    forgetCartMemory()
    forgetOrders()
    window.location.assign('/cabinet')
  }
  return (
    <Button variant={quiet ? 'text' : 'outline'} onClick={exit} disabled={busy}>
      <LogOut size={20} strokeWidth={1.75} aria-hidden />
      Выйти
    </Button>
  )
}
