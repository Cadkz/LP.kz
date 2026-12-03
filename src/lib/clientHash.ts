import { createHmac } from 'node:crypto'

/**
 * Отметка адреса посетителя для лимита частоты (как на cad.kz): сам адрес не хранится, только
 * отпечаток с секретом сайта — по нему нельзя восстановить IP.
 */
export function clientHash(request: Request) {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const address = request.headers.get('x-real-ip') ?? forwarded
  if (!address) return ''
  return createHmac('sha256', process.env.PAYLOAD_SECRET ?? '')
    .update(address)
    .digest('hex')
    .slice(0, 16)
}
