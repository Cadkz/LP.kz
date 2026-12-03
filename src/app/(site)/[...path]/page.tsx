import { notFound, permanentRedirect } from 'next/navigation'
import { manualRedirectFor } from '@/lib/legacy'
import { cms } from '@/lib/payload'

type Props = { params: Promise<{ path: string[] }> }

/**
 * Адрес, которого нет на сайте: если для него заведено перенаправление в админке
 * («Перенаправления»), ведём туда постоянно, иначе — «Страница не найдена». Старые адреса
 * l-p.kz сюда не попадают: их обрабатывает src/app/legacy-address.
 */
export default async function UnknownPage({ params }: Props) {
  const path = `/${(await params).path.join('/')}`
  const target = await manualRedirectFor(await cms(), path)
  if (target) permanentRedirect(target)
  notFound()
}
