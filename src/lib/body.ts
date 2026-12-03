import { cms } from './payload'
import { bodyPictures } from './pictures'
import { imageSources, parseBody } from './richText'

/** Текст из поля «Текст» (разметка сайта) → блоки для ArticleBody и картинки из «Медиа». */
export async function bodyContent(markup: string | null | undefined) {
  const blocks = parseBody(markup ?? '')
  const sources = imageSources(blocks)
  const pictures = sources.length ? await bodyPictures(await cms(), sources) : new Map()
  return { blocks, pictures }
}
