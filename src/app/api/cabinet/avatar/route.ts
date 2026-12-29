import { reply } from '@/lib/adminApi'
import { avatarImage } from '@/lib/cabinet/avatar'
import { cabinetRequest } from '@/lib/cabinet/request'
import { getViewer } from '@/lib/cabinet/viewer'

/** Фото 512 × 512 в JPEG — до 200 КБ; запас на «тяжёлые» снимки. */
const MAX_BODY = 700_000

/** Фото ученика: загрузить (`photo` — строка data:) или убрать (`photo: null`). Только своё. */
export async function POST(request: Request) {
  const checked = await cabinetRequest(request, MAX_BODY)
  if ('error' in checked) return checked.error
  const viewer = await getViewer()
  if (viewer?.preview) return reply({ error: 'В просмотре ничего изменить нельзя.' }, 403)
  if (!viewer?.student)
    return reply({ error: 'Вход закончился. Обновите страницу и войдите ещё раз.' }, 401)
  const { data, payload } = checked
  const avatar = data.photo === null ? null : await avatarImage(data.photo)
  if (data.photo !== null && !avatar)
    return reply({ error: 'Не получилось открыть фото. Выберите другое: JPG, PNG или WebP.' }, 422)
  await payload.update({
    collection: 'students',
    id: viewer.student.id,
    data: { avatar },
    overrideAccess: true,
    depth: 0,
  })
  return reply({ ok: true })
}
