import { bodyContent } from '@/lib/body'
import { getContacts } from '@/lib/contacts'
import { ArticleBody } from '../ArticleBody/ArticleBody'

/** Текст из админки (разметка сайта) на странице: блоки, картинки из «Медиа», контакты. */
export async function BodyText({ markup }: { markup: string | null | undefined }) {
  if (!markup?.trim()) return null
  const [{ blocks, pictures }, contacts] = await Promise.all([bodyContent(markup), getContacts()])
  if (!blocks.length) return null
  return <ArticleBody blocks={blocks} pictures={pictures} contacts={contacts} />
}
