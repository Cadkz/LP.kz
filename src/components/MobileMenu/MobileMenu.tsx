'use client'

import { CircleUserRound, Menu } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { type ReactNode, useEffect, useState } from 'react'
import { useStudentName } from '@/lib/studentName'
import { ButtonLink } from '../Button/Button'
import { Drawer } from '../Drawer/Drawer'
import { NavLinks } from '../NavLinks/NavLinks'
import styles from './MobileMenu.module.css'

/**
 * Меню на телефоне и планшете (до 960 px): разделы, кнопка «Выбрать курс» (в шапке телефона
 * её нет — аудит 14.12.2026), личный кабинет (когда включён) и контакты в выдвижной панели.
 */
export function MobileMenu({ contacts, cabinet }: { contacts: ReactNode; cabinet: boolean }) {
  const [open, setOpen] = useState(false)
  const student = useStudentName()
  const pathname = usePathname()
  // Переход на другую страницу закрывает меню.
  // biome-ignore lint/correctness/useExhaustiveDependencies: закрываем именно при смене адреса
  useEffect(() => setOpen(false), [pathname])
  return (
    <>
      <button
        type="button"
        className={styles.toggle}
        aria-label="Меню"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Menu size={24} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Меню" side="left">
        <NavLinks layout="stack" />
        <div className={styles.cta}>
          <ButtonLink href="/courses" block>
            Выбрать курс
          </ButtonLink>
          {cabinet && (
            <ButtonLink href="/cabinet" variant="outline" block>
              <CircleUserRound size={20} strokeWidth={1.75} aria-hidden />
              {student ? `Кабинет: ${student}` : 'Личный кабинет'}
            </ButtonLink>
          )}
        </div>
        <div className={styles.contacts}>{contacts}</div>
      </Drawer>
    </>
  )
}
