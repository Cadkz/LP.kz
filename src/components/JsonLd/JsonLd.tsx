/**
 * Разметка schema.org для поисковиков (JSON-LD). Знак «<» экранируется: текст из админки
 * не может закрыть тег script.
 */
export function JsonLd({ data }: { data: object }) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c')
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD выводится только так; «<» экранирован выше
      dangerouslySetInnerHTML={{ __html: json }}
    />
  )
}
