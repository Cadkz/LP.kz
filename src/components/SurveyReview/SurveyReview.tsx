import { SURVEY_PUBLISH_LABEL, SURVEY_VIDEO_LABEL } from '@/domain/survey.mjs'
import { CabinetCheck } from '../CabinetForm/CabinetForm'
import type { StepProps } from '../CabinetSurvey/answers'
import { OrderInput } from '../OrderInput/OrderInput'
import { SurveyArea } from '../SurveyArea/SurveyArea'

/** Шаг 3 анкеты: отзыв о курсе, можно ли его показать, ссылки на соцсети. */
export function SurveyReview({ answers, errors, change }: StepProps) {
  return (
    <>
      <SurveyArea
        name="review"
        label="Отзыв о курсе"
        hint="Напишите как можно подробнее, что в курсе и нашей работе понравилось, а что нет"
        required
        value={answers.review}
        error={errors.review}
        onChange={(review) => change({ review })}
      />
      <CabinetCheck
        name="publishOk"
        checked={answers.publishOk}
        onChange={(publishOk) => change({ publishOk })}
      >
        {SURVEY_PUBLISH_LABEL}
      </CabinetCheck>
      <CabinetCheck
        name="videoOk"
        checked={answers.videoOk}
        onChange={(videoOk) => change({ videoOk })}
      >
        {SURVEY_VIDEO_LABEL}
      </CabinetCheck>
      <OrderInput
        name="socials"
        label="Отметить вас в публикации"
        hint="Ссылки на ваши соцсети"
        optional
        maxLength={500}
        value={answers.socials}
        error={errors.socials}
        onChange={(event) => change({ socials: event.target.value })}
      />
    </>
  )
}
