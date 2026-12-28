import { reply } from '@/lib/adminApi'
import { getViewer } from '@/lib/cabinet/viewer'

/**
 * Данные вошедшего ученика для корзины: ФИО, телефон и почта, с которой вошёл. Только свои и только по
 * своему входу; у сотрудника, который смотрит чужой кабинет, — пусто.
 */
export async function GET() {
  const viewer = await getViewer()
  if (!viewer?.student || viewer.preview || viewer.subject.kind !== 'email') return reply({})
  const { name, phone } = viewer.student
  return reply({ name: name ?? '', phone: phone ?? '', email: viewer.subject.email })
}
