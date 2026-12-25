'use client'

import { useRouter } from 'next/navigation'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { focusFirstError } from '@/lib/formFocus'
import type { PeopleCourse } from '@/lib/orderPeople'
import { Button } from '../Button/Button'
import { OrderInput } from '../OrderInput/OrderInput'
import { OrderSection, orderSectionStyles as section } from '../OrderSection/OrderSection'
import styles from './PeopleForm.module.css'

type Props = { number: string; orderKey: string; courses: PeopleCourse[] }

/** Поля формы → { id строки заказа: сотрудники }; пустые строки сервер пропустит. */
function collect(form: HTMLFormElement, courses: PeopleCourse[]) {
  const data = new FormData(form)
  const value = (name: string) => String(data.get(name) ?? '')
  return Object.fromEntries(
    courses.map((course) => [
      course.id,
      Array.from({ length: course.free }, (_, i) => ({
        name: value(`${course.id}.${i}.name`),
        phone: value(`${course.id}.${i}.phone`),
        email: value(`${course.id}.${i}.email`),
      })),
    ]),
  )
}

/** Сотрудники по курсам: уже вписанные — списком, свободные места — полями. Можно вписать не всех сразу. */
export function PeopleForm({ number, orderKey, courses }: Props) {
  const router = useRouter()
  const form = useRef<HTMLFormElement>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const left = courses.reduce((sum, course) => sum + course.free, 0)

  useEffect(() => {
    if (form.current && Object.keys(errors).length) focusFirstError(form.current)
  }, [errors])

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const element = event.currentTarget
    setBusy(true)
    setErrors({})
    setSaved(false)
    try {
      const response = await fetch('/api/order/people', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ number, key: orderKey, people: collect(element, courses) }),
      })
      const reply = await response.json().catch(() => ({}))
      if (response.ok) {
        element.reset()
        setSaved(true)
        router.refresh()
      } else if (reply.errors)
        setErrors({ form: 'Проверьте поля, отмеченные красным.', ...reply.errors })
      else setErrors({ form: reply.error ?? 'Не удалось сохранить. Повторите через минуту.' })
    } catch {
      setErrors({ form: 'Нет связи с сайтом. Проверьте интернет и отправьте ещё раз.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form ref={form} className={styles.form} onSubmit={onSubmit} noValidate>
      {courses.map((course) => (
        <OrderSection key={course.id} title={course.title} note={course.when}>
          {course.names.length > 0 && (
            <p className={styles.names}>Вписаны: {course.names.join(', ')}</p>
          )}
          {Array.from({ length: course.free }, (_, i) => {
            const id = `${course.id}.${i}`
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: номер свободного места, строки не переставляются
              <div key={`${course.names.length}-${i}`} className={styles.person}>
                <p className={styles.title}>Сотрудник {course.names.length + i + 1}</p>
                <div className={section.grid}>
                  <div className={section.wide}>
                    <OrderInput
                      name={`${id}.name`}
                      label="Фамилия, имя, отчество (при наличии)"
                      hint="Так будет написано в сертификате"
                      error={errors[`${id}.name`]}
                    />
                  </div>
                  <OrderInput
                    name={`${id}.phone`}
                    label="Телефон"
                    type="tel"
                    inputMode="tel"
                    placeholder="+7 701 123-45-67"
                    error={errors[`${id}.phone`]}
                  />
                  <OrderInput
                    name={`${id}.email`}
                    label="Почта"
                    type="email"
                    inputMode="email"
                    hint="Своя у каждого: на неё придут ссылки и вход в кабинет"
                    error={errors[`${id}.email`]}
                  />
                </div>
              </div>
            )
          })}
        </OrderSection>
      ))}
      {errors.form && (
        <p className={styles.error} role="alert">
          {errors.form}
        </p>
      )}
      {saved && (
        <p className={styles.saved} role="status">
          Сохранили. {left > 0 ? 'Остальных можно вписать позже по этой же ссылке.' : ''}
        </p>
      )}
      {left > 0 && (
        <Button type="submit" disabled={busy} className={styles.submit}>
          {busy ? 'Сохраняю…' : 'Сохранить сотрудников'}
        </Button>
      )}
    </form>
  )
}
