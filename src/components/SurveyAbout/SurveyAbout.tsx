import { SURVEY_CHOICES } from '@/domain/survey.mjs'
import type { StepProps } from '../CabinetSurvey/answers'
import { OrderInput } from '../OrderInput/OrderInput'
import { SurveyChoice } from '../SurveyChoice/SurveyChoice'
import styles from './SurveyAbout.module.css'

type ChoiceKey = keyof typeof SURVEY_CHOICES

/** Шаг 1 анкеты: данные для сертификата и впечатления от курса (вопросы 1–6). */
export function SurveyAbout({ answers, errors, change }: StepProps) {
  return (
    <>
      <fieldset className={styles.group}>
        <legend className={styles.legend}>Ваши данные для сертификата</legend>
        <OrderInput
          name="name"
          label="ФИО полностью"
          hint="Так будет написано в сертификате"
          autoComplete="name"
          value={answers.name}
          error={errors.name}
          onChange={(event) => change({ name: event.target.value })}
        />
        <div className={styles.pair}>
          <OrderInput
            name="company"
            label="Компания, в которой вы работаете"
            autoComplete="organization"
            value={answers.company}
            error={errors.company}
            onChange={(event) => change({ company: event.target.value })}
          />
          <OrderInput
            name="position"
            label="Должность"
            autoComplete="organization-title"
            value={answers.position}
            error={errors.position}
            onChange={(event) => change({ position: event.target.value })}
          />
        </div>
        <OrderInput
          name="companyAddress"
          label="Адрес компании"
          optional
          value={answers.companyAddress}
          error={errors.companyAddress}
          onChange={(event) => change({ companyAddress: event.target.value })}
        />
        <div className={styles.pair}>
          <OrderInput
            name="phone"
            label="Контактный телефон"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+7 701 123-45-67"
            value={answers.phone}
            error={errors.phone}
            onChange={(event) => change({ phone: event.target.value })}
          />
          <OrderInput
            name="email"
            label="Почта"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={answers.email}
            error={errors.email}
            onChange={(event) => change({ email: event.target.value })}
          />
        </div>
      </fieldset>
      {(Object.keys(SURVEY_CHOICES) as ChoiceKey[]).map((key) => {
        const question = SURVEY_CHOICES[key]
        const other = 'other' in question ? question.other : null
        return (
          <SurveyChoice
            key={key}
            name={key}
            title={question.title}
            options={question.options}
            value={answers[key]}
            onChange={(value) => change({ [key]: value })}
            other={
              other
                ? {
                    name: other,
                    value: answers[other],
                    onChange: (value) => change({ [other]: value }),
                  }
                : undefined
            }
          />
        )
      })}
    </>
  )
}
