import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { RequestView } from '@/components/RequestView/RequestView'
import { requestTopic } from '@/domain/requestTopic.mjs'
import { getRequestContext } from '@/lib/catalog'
import { getContacts } from '@/lib/contacts'

export const metadata: Metadata = {
  title: 'Заявка',
  // Страница формы — не для поиска.
  robots: { index: false, follow: true },
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/**
 * Заявка с сайта: /request?kind=signup|reserve|corporate|question&course=<адрес>&launch=<ID>&topic=exam.
 * Курса нет или снят с публикации — в каталог (кроме общего вопроса и обучения сотрудников без курса).
 */
export default async function RequestPage({ searchParams }: Props) {
  const params = await searchParams
  const slug = one(params.course)?.trim() || null
  const launch = Number(one(params.launch))
  const context = await getRequestContext(
    one(params.kind) ?? 'question',
    slug && /^[a-z0-9-]{1,120}$/.test(slug) ? slug : null,
    Number.isSafeInteger(launch) && launch > 0 ? launch : null,
  )
  if (!context) redirect('/courses')
  // Обучение сотрудников без курса — форма внизу страницы «Компаниям» (аудит 25.12.2026, № 35).
  if (context.kind === 'corporate' && !context.course) redirect('/companies#request')
  if (context.course)
    return <RequestView context={context} page={`/courses/${context.course.slug}`} />
  const topic = requestTopic(one(params.topic))
  const contacts = await getContacts()
  return (
    <RequestView
      context={context}
      page={topic?.page ?? '/request'}
      topic={topic}
      help={{ phone: contacts.callPhone, whatsapp: contacts.whatsappHref }}
    />
  )
}
