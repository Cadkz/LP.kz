import { createHmac } from 'node:crypto'
import type { Payload } from 'payload'
import { splitProgram } from '@/domain/courseProgram.mjs'
import { isMobilePhone } from '@/domain/phone.mjs'
import { getLaunches, nextLaunch } from '../catalog'
import { siteUrl } from '../seo'
import type { ProgramModel } from './programPdf'

/** Ключ ссылки на PDF программы: открыть её может тот, кто оставил контакт (мягкая защита). */
export function programKey(slug: string) {
  const secret = process.env.PAYLOAD_SECRET ?? 'lp'
  return createHmac('sha256', secret).update(`program:${slug}`).digest('base64url').slice(0, 22)
}

export const programPath = (slug: string) => `/api/course-program?c=${slug}&key=${programKey(slug)}`

export const programFileName = (slug: string) => `programma-${slug}.pdf`

/** Данные для PDF программы курса; курса нет или он снят — null. */
export async function programModel(payload: Payload, slug: string): Promise<ProgramModel | null> {
  const { docs } = await payload.find({
    collection: 'courses',
    where: { and: [{ slug: { equals: slug } }, { status: { equals: 'published' } }] },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const course = docs[0]
  if (!course) return null
  const [launches, site] = await Promise.all([
    getLaunches({ course: { equals: course.id } }),
    payload.findGlobal({ slug: 'site-settings', depth: 0 }),
  ])
  const next = nextLaunch(launches)
  const program = splitProgram(course.description)
  return {
    title: course.title,
    summary: course.summary ?? null,
    duration: course.duration ?? null,
    skills: (course.skills ?? []).map((item) => item.text).filter(Boolean),
    next: next ? `Ближайшая группа: ${next.period}` : null,
    program,
    text: program ? null : (course.description ?? null),
    // Звонить — на мобильный (решение владельца: в «позвоните нам» — мобильный, не городской).
    phone:
      (site.phones ?? []).find((item) => isMobilePhone(item.tel))?.label ??
      site.phones?.[0]?.label ??
      null,
    url: `${siteUrl()}/courses/${slug}`,
  }
}
