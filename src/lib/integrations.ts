import type { Payload } from 'payload'

const options = { overrideAccess: true, depth: 0 } as const

/** Служебная запись по ключу (коллекция integrations): что и когда сделал сервер. */
export async function loadState<T>(payload: Payload, key: string): Promise<T | null> {
  const { docs } = await payload.find({
    collection: 'integrations',
    where: { key: { equals: key } },
    limit: 1,
    ...options,
  })
  return (docs[0]?.state as T | undefined) ?? null
}

/** Записать служебную запись (создать, если её ещё нет). */
export async function saveState(payload: Payload, key: string, state: object) {
  const { docs } = await payload.find({
    collection: 'integrations',
    where: { key: { equals: key } },
    limit: 1,
    ...options,
  })
  const doc = docs[0]
  if (doc)
    await payload.update({
      collection: 'integrations',
      id: doc.id,
      data: { state: state as Record<string, unknown> },
      ...options,
    })
  else
    await payload.create({
      collection: 'integrations',
      data: { key, state: state as Record<string, unknown> },
      ...options,
    })
}
