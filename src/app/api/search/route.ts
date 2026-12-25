import type { NextRequest } from 'next/server'
import { readSearch } from '@/domain/courseSearch.mjs'
import { SUGGEST_MIN } from '@/domain/siteSearch.mjs'
import { suggestSite } from '@/lib/siteSearch'

/** Подсказки поиска под полем (шапка, главная): курсы, тренеры, новости. Только чтение. */
export async function GET(request: NextRequest) {
  const query = readSearch(request.nextUrl.searchParams.get('q'))
  if (!query || query.length < SUGGEST_MIN) {
    return Response.json({
      query: query ?? '',
      answers: [],
      courses: [],
      trainers: [],
      news: [],
      more: false,
    })
  }
  return Response.json(await suggestSite(query))
}
