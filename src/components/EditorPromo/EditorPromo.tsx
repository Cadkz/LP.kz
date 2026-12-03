'use client'

import { useId, useState } from 'react'
import { PROMO_CONTACTS, PROMO_TEXT_LINES } from '@/domain/promoBlock.mjs'
import type { PromoValues } from '@/lib/useEditorPromo'
import { AdminButton } from '../AdminButton/AdminButton'
import styles from './EditorPromo.module.css'

type Props = {
  initial: PromoValues
  /** Правка уже вставленного блока: кнопка «Сохранить» и «Удалить блок». */
  editing: boolean
  onSubmit: (values: PromoValues) => void
  onRemove: () => void
  onCancel: () => void
  /** «Выше» / «Ниже» — только у вставленного блока. */
  onMove: (direction: -1 | 1) => void
  canUp: boolean
  canDown: boolean
}

const CONTACTS_HINT = [
  ...PROMO_CONTACTS.phones.map((phone) => phone.label),
  `WhatsApp ${PROMO_CONTACTS.whatsapp.label}`,
  PROMO_CONTACTS.email,
]
  .filter(Boolean)
  .join(', ')

/** Что не так с полями — текст ошибки или null. */
function problem({ title, text, label, href }: PromoValues): string | null {
  if (!title.trim() && !text.trim()) return 'Заполните заголовок или текст.'
  if (text.split('\n').filter((line) => line.trim()).length > PROMO_TEXT_LINES)
    return `Текст — не больше ${PROMO_TEXT_LINES} строк: блок должен быть коротким.`
  if (label.trim() && !href.trim()) return 'Укажите ссылку для кнопки.'
  if (href.trim() && !label.trim()) return 'Укажите надпись на кнопке.'
  if (href.trim() && !/^(https?:\/\/|\/)\S+$/i.test(href.trim()))
    return 'Ссылка начинается с / (страница этого сайта) или с https://'
  return null
}

/**
 * Окошко рекламного блока под кнопками редактора: заголовок, 1–2 строки, кнопка (надпись
 * и ссылка) и галочка «Показать контакты». Блок хранится в разметке поля «Текст».
 */
export function EditorPromo({
  initial,
  editing,
  onSubmit,
  onRemove,
  onCancel,
  onMove,
  canUp,
  canDown,
}: Props) {
  const id = useId()
  const [values, setValues] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<PromoValues>) => {
    setValues((current) => ({ ...current, ...patch }))
    setError(null)
  }
  const submit = () => {
    const found = problem(values)
    if (found) setError(found)
    else onSubmit(values)
  }
  return (
    <fieldset
      className={styles.root}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onCancel()
      }}
    >
      <legend className={styles.legend}>Рекламный блок</legend>
      <label className={styles.field} htmlFor={`${id}-title`}>
        <span>Заголовок</span>
        <input
          id={`${id}-title`}
          className={styles.input}
          // biome-ignore lint/a11y/noAutofocus: окошко открывается по кнопке, заголовок вводят сразу
          autoFocus
          value={values.title}
          maxLength={120}
          placeholder="Например: Скидка 30% на SCAD Office до конца года"
          onChange={(event) => set({ title: event.target.value })}
        />
      </label>
      <label className={styles.field} htmlFor={`${id}-text`}>
        <span>Текст — 1–2 строки</span>
        <textarea
          id={`${id}-text`}
          className={styles.input}
          rows={2}
          maxLength={300}
          value={values.text}
          placeholder="Коротко: что получит клиент и до какого числа"
          onChange={(event) => set({ text: event.target.value })}
        />
      </label>
      <div className={styles.pair}>
        <label className={styles.field} htmlFor={`${id}-label`}>
          <span>Надпись на кнопке</span>
          <input
            id={`${id}-label`}
            className={styles.input}
            maxLength={40}
            value={values.label}
            placeholder="Оставить заявку"
            onChange={(event) => set({ label: event.target.value })}
          />
        </label>
        <label className={styles.field} htmlFor={`${id}-href`}>
          <span>Ссылка кнопки</span>
          <input
            id={`${id}-href`}
            className={styles.input}
            value={values.href}
            placeholder="/catalog/… или https://…"
            onChange={(event) => set({ href: event.target.value })}
          />
        </label>
      </div>
      <label className={styles.check} htmlFor={`${id}-contacts`}>
        <input
          id={`${id}-contacts`}
          type="checkbox"
          checked={values.contacts}
          onChange={(event) => set({ contacts: event.target.checked })}
        />
        <span>
          Показать контакты <span className={styles.hint}>({CONTACTS_HINT})</span>
        </span>
      </label>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.row}>
        <AdminButton onClick={submit}>{editing ? 'Сохранить блок' : 'Вставить'}</AdminButton>
        <AdminButton secondary onClick={onCancel}>
          Отмена
        </AdminButton>
        {editing && (
          <>
            <AdminButton secondary disabled={!canUp} onClick={() => onMove(-1)}>
              ↑ Выше
            </AdminButton>
            <AdminButton secondary disabled={!canDown} onClick={() => onMove(1)}>
              ↓ Ниже
            </AdminButton>
          </>
        )}
        {editing && (
          <AdminButton secondary className={styles.remove} onClick={onRemove}>
            Удалить блок
          </AdminButton>
        )}
      </div>
      <p className={styles.hint}>
        Переставить блок: «Выше» / «Ниже» или перетащите его мышкой в тексте. Кнопка без надписи и
        ссылки не показывается. Ссылка на страницу этого сайта начинается с /, на другой сайт — с
        https:// (откроется в новой вкладке).
      </p>
    </fieldset>
  )
}
