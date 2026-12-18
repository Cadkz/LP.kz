import { SURVEY_RATINGS, SURVEY_TEXTS } from '@/domain/survey.mjs'
import type { StepProps } from '../CabinetSurvey/answers'
import { SurveyArea } from '../SurveyArea/SurveyArea'
import { SurveyRating } from '../SurveyRating/SurveyRating'
import styles from './SurveyOpinion.module.css'

type RatingKey = keyof typeof SURVEY_RATINGS
type TextKey = keyof typeof SURVEY_TEXTS

const TOP: TextKey[] = ['skills', 'prospects', 'recommend']
const BOTTOM: TextKey[] = ['programs', 'wishes']

/** Шаг 2 анкеты: навыки, перспективы, оценки от 1 до 5, программы (вопросы 7–11). */
export function SurveyOpinion({ answers, errors, change }: StepProps) {
  const area = (key: TextKey) => (
    <SurveyArea
      key={key}
      name={key}
      label={SURVEY_TEXTS[key]}
      value={answers[key]}
      error={errors[key]}
      onChange={(value) => change({ [key]: value })}
    />
  )
  return (
    <>
      {TOP.map(area)}
      <fieldset className={styles.ratings}>
        <legend className={styles.legend}>Оцените от 1 до 5</legend>
        <p className={styles.hint}>1 — плохо, 5 — отлично</p>
        <div className={styles.grid}>
          {(Object.keys(SURVEY_RATINGS) as RatingKey[]).map((key) => (
            <SurveyRating
              key={key}
              name={key}
              label={SURVEY_RATINGS[key]}
              value={answers[key]}
              error={errors[key]}
              onChange={(value) => change({ [key]: value })}
            />
          ))}
        </div>
      </fieldset>
      {BOTTOM.map(area)}
    </>
  )
}
