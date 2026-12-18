import type { Payload } from 'payload'
import { reviewSignature, SURVEY_RATINGS } from '@/domain/survey.mjs'
import { siteUrl } from '../seo'
import { notifySurvey } from '../telegram/notify'
import { loadCourses } from './data'
import type { Subject } from './viewer'

const options = { overrideAccess: true, depth: 0 } as const

const relId = (value: number | { id: number } | null | undefined) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

export type SurveyAnswers = ReturnType<typeof import('@/domain/survey.mjs').checkSurvey>['value']

/** Курс группы — для отзыва на странице курса. */
async function courseOf(payload: Payload, groupId: number | null) {
  if (!groupId) return null
  const group = await payload.findByID({ collection: 'study-groups', id: groupId, ...options })
  const launchId = relId(group.launch)
  if (!launchId) return null
  const launch = await payload.findByID({ collection: 'launches', id: launchId, ...options })
  return relId(launch.course)
}

/** Черновик отзыва на сайте: ученик разрешил публикацию. Включает его сотрудник. */
async function reviewDraft(payload: Payload, answers: SurveyAnswers, course: number | null) {
  const review = await payload.create({
    collection: 'reviews',
    data: {
      name: reviewSignature(answers.name),
      status: 'draft',
      position: answers.position || null,
      company: answers.company || null,
      course,
      text: answers.review,
      // Новее — выше: секунды с 1970 года больше номеров отзывов со старого сайта.
      received: Math.floor(Date.now() / 1000),
    },
    ...options,
  })
  return review.id
}

/**
 * Ученик отправил анкету слушателя. Только своя запись, только открытая и ещё не отправленная
 * анкета: вторую не примет и база (одна анкета на ученика группы). ФИО из анкеты — в «ФИО для
 * сертификата», пока сертификат не выдан.
 */
export async function submitSurvey(
  payload: Payload,
  subject: Subject,
  memberId: number,
  answers: SurveyAnswers,
): Promise<'ok' | 'closed'> {
  if (subject.kind === 'example') return 'closed'
  const course = (await loadCourses(payload, subject)).find(
    (item) => item.survey?.member === memberId,
  )
  if (course?.survey?.state !== 'open') return 'closed'
  const member = await payload.findByID({ collection: 'group-members', id: memberId, ...options })
  const groupId = relId(member.group)
  let survey: { id: number }
  try {
    survey = await payload.create({
      collection: 'course-surveys',
      data: { member: memberId, group: groupId, courseTitle: course.title, ...answers },
      ...options,
    })
  } catch {
    // Вторая вкладка или двойное нажатие: анкета уже сохранена.
    return 'closed'
  }
  if (!member.certificate)
    await payload.update({
      collection: 'group-members',
      id: memberId,
      data: { certificateName: answers.name, nameConfirmedAt: new Date().toISOString() },
      ...options,
    })
  if (answers.publishOk) {
    const draft = await reviewDraft(payload, answers, await courseOf(payload, groupId))
    await payload.update({
      collection: 'course-surveys',
      id: survey.id,
      data: { reviewDraft: draft },
      ...options,
    })
  }
  await notifySurvey(payload, {
    id: survey.id,
    name: answers.name,
    course: course.title,
    company: answers.company,
    ratings: Object.entries(SURVEY_RATINGS).map(([key, label]) => [
      label,
      answers[key as keyof typeof SURVEY_RATINGS],
    ]),
    review: answers.review,
    publishOk: answers.publishOk,
    videoOk: answers.videoOk,
    adminUrl: `${siteUrl()}/admin/collections/course-surveys/${survey.id}`,
  })
  return 'ok'
}
