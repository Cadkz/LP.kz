'use client'

import { useRouter } from 'next/navigation'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { checkSurvey, SURVEY_STEPS } from '@/domain/survey.mjs'
import { cabinetCall } from '@/lib/cabinetCall'
import { Button } from '../Button/Button'
import { CabinetMessage } from '../CabinetForm/CabinetForm'
import { CabinetSteps } from '../CabinetSteps/CabinetSteps'
import { SurveyAbout } from '../SurveyAbout/SurveyAbout'
import { SurveyOpinion } from '../SurveyOpinion/SurveyOpinion'
import { SurveyReview } from '../SurveyReview/SurveyReview'
import { type Answers, emptyAnswers } from './answers'
import styles from './CabinetSurvey.module.css'
import { readDraft, saveDraft } from './draft'

const STEPS = ['Данные и впечатления', 'Навыки и оценки', 'Отзыв'] as const
const PAGES = [SurveyAbout, SurveyOpinion, SurveyReview]

type Props = {
  member: number
  prefill: { name: string; phone: string; email: string }
  /** Смотрит сотрудник: листать шаги можно, отправить — нет. */
  disabled: boolean
}

/** На каком шаге первое поле с ошибкой. */
const stepOf = (errors: Record<string, string>) =>
  SURVEY_STEPS.findIndex((keys) => keys.some((key) => key in errors))

/**
 * Анкета слушателя (18.12.2026) — вместо Яндекс Формы: три шага, «Далее» проверяет только свой
 * шаг. Ответы до отправки лежат в браузере: закрыли страницу на середине — не пропадут.
 */
export function CabinetSurvey({ member, prefill, disabled }: Props) {
  const router = useRouter()
  const [answers, setAnswers] = useState<Answers>(() => emptyAnswers(prefill))
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const top = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const draft = readDraft(member)
    if (draft) setAnswers((now) => ({ ...now, ...draft }))
  }, [member])

  function change(patch: Partial<Answers>) {
    const next = { ...answers, ...patch }
    setAnswers(next)
    saveDraft(member, next)
    setError(null)
    const rest = { ...errors }
    for (const key of Object.keys(patch)) delete rest[key]
    setErrors(rest)
  }

  function show(next: number) {
    setStep(next)
    top.current?.scrollIntoView({ block: 'start' })
    top.current?.focus({ preventScroll: true })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    // Сотрудник в просмотре вписать ничего не может — просто листает шаги.
    if (disabled) return show(Math.min(step + 1, STEPS.length - 1))
    const found = checkSurvey(answers, step).errors
    setErrors(found)
    if (Object.keys(found).length) return show(Math.min(step, stepOf(found)))
    if (step < STEPS.length - 1) return show(step + 1)
    setBusy(true)
    const reply = await cabinetCall('profile', { action: 'survey', member, answers })
    setBusy(false)
    if (reply.errors) {
      setErrors(reply.errors)
      return show(Math.max(0, stepOf(reply.errors)))
    }
    if (reply.error) return setError(reply.error)
    saveDraft(member, null)
    router.refresh()
  }

  const Page = PAGES[step] ?? SurveyAbout
  const last = step === STEPS.length - 1
  return (
    <section className={styles.survey} aria-labelledby="survey">
      <h2 id="survey" ref={top} tabIndex={-1} className={styles.title}>
        Анкета слушателя
      </h2>
      <p className={styles.lead}>
        По ней выпишем сертификат. Три коротких шага, около 5 минут. Ответы сохраняются, можно
        вернуться позже.
      </p>
      <CabinetSteps steps={STEPS} current={step} label="Шаги анкеты" row />
      <form className={styles.form} onSubmit={submit} noValidate>
        <fieldset className={styles.fields} disabled={disabled}>
          <Page answers={answers} errors={errors} change={change} />
        </fieldset>
        {Object.keys(errors).length > 0 && <CabinetMessage error="Проверьте отмеченные поля." />}
        <CabinetMessage error={error} />
        <div className={styles.actions}>
          {step > 0 && (
            <Button variant="outline" onClick={() => show(step - 1)}>
              Назад
            </Button>
          )}
          <Button type="submit" disabled={busy || (last && disabled)}>
            {last ? (busy ? 'Отправляем…' : 'Отправить анкету') : 'Далее'}
          </Button>
        </div>
      </form>
    </section>
  )
}
