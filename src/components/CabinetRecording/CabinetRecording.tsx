'use client'

import { CirclePlay, X } from 'lucide-react'
import { useState } from 'react'
import { ArticleVideo } from '../ArticleVideo/ArticleVideo'
import { Button, ButtonLink } from '../Button/Button'
import styles from './CabinetRecording.module.css'

/** Владелец, 18.12.2026: у каждой записи урока. */
export const RECORDING_RULE = 'Копирование, распространение и скачивание записи урока запрещено'

/** Запись урока: плеер раскрывается под строкой урока, грузится только по нажатию. */
export function CabinetRecording({
  title,
  href,
  embed,
}: {
  title: string
  href: string
  embed: string | null
}) {
  const [open, setOpen] = useState(false)
  if (!embed)
    return (
      <ButtonLink href={href} variant="outline" size="sm" external>
        <CirclePlay size={16} strokeWidth={1.75} aria-hidden />
        Смотреть запись
      </ButtonLink>
    )
  return (
    <>
      <Button variant="outline" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? (
          <X size={16} strokeWidth={1.75} aria-hidden />
        ) : (
          <CirclePlay size={16} strokeWidth={1.75} aria-hidden />
        )}
        {open ? 'Закрыть запись' : 'Смотреть запись'}
      </Button>
      {open && (
        <div className={styles.player}>
          <p className={styles.rule}>{RECORDING_RULE}</p>
          <ArticleVideo title={title} embed={embed} watch={href} />
        </div>
      )}
    </>
  )
}
