import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { type RequestHelp, RequestView } from '@/components/RequestView/RequestView'
import { getRequestContext } from '@/lib/catalog'
import { getContacts } from '@/lib/contacts'
import { getHomeBlocks } from '@/lib/homePage'

export const metadata: Metadata = {
  title: 'Заявка',
  // Страница формы — не для поиска.
  robots: { index: false, follow: true },
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/**
 * Заявка с сайта: /request?kind=signup|reserve|corporate|question&course=<адрес>&launch=<ID>.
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
  const page = context.course ? `/courses/${context.course.slug}` : '/request'
  return <RequestView context={context} page={page} help={await requestHelp(context)} />
}

/** Справа от формы без курса: пункты «Обучения сотрудников» (как на главной) и контакты. */
async function requestHelp(context: {
  kind: string
  course: unknown
}): Promise<RequestHelp | undefined> {
  if (context.course) return undefined
  const [contacts, blocks] = await Promise.all([
    getContacts(),
    context.kind === 'corporate' ? getHomeBlocks() : null,
  ])
  return {
    points: blocks?.corporate.points ?? [],
    phone: contacts.callPhone,
    whatsapp: contacts.whatsappHref,
  }
}
