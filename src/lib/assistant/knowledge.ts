import type { Payload } from 'payload'
import { getCommonBlocks } from '../coursePage'

export type KnowledgeEntry = { product: string; text: string }

const options = { overrideAccess: true, depth: 0 } as const

/**
 * База знаний Лайни: включённые записи «База знаний Лайни» из админки и общие тексты страницы
 * курса («Страница курса — общие блоки»: как проходит обучение, сертификат, вопросы и ответы) —
 * их владелец уже написал для сайта, второй раз вписывать не нужно. Общие тексты отбираются
 * по теме вопроса, как остальные записи с темой.
 */
export async function loadKnowledge(payload: Payload): Promise<KnowledgeEntry[]> {
  const [{ docs }, common] = await Promise.all([
    payload.find({
      collection: 'assistant-knowledge',
      where: { active: { equals: true } },
      sort: 'position',
      limit: 1000,
      select: { product: true, text: true },
      ...options,
    }),
    getCommonBlocks().catch(() => null),
  ])
  const own = docs.map((doc) => ({ product: doc.product || 'Все', text: doc.text }))
  const site: KnowledgeEntry[] = common
    ? [
        ...common.howItWorks.map((step) => ({
          product: 'Как проходит обучение',
          text: `${step.title}: ${step.text}`,
        })),
        ...(common.certificate?.text
          ? [
              { product: 'Сертификат', text: common.certificate.text },
              ...(common.certificate.autodesk
                ? [{ product: 'Сертификат: курсы Autodesk', text: common.certificate.autodesk }]
                : []),
            ]
          : []),
        ...common.faq.map((row) => ({
          product: 'Вопросы о курсах',
          text: `${row.question} — ${row.answer}`,
        })),
      ]
    : []
  return [...own, ...site]
}
