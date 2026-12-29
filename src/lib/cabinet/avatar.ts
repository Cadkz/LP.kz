import sharp from 'sharp'

/** Сторона готового фото: в профиле его показываем 96 px, на чётком экране — вдвое больше. */
const SIDE = 192
/** Браузер уже уменьшил фото до 512 px; больше этого — не наша страница. */
const MAX_PIXELS = 2048 * 2048
const DATA_URL = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/

/**
 * Фото ученика → маленький квадрат WebP строкой data:. Картинку всегда собираем заново: в базу не попадает
 * ни чужой файл под видом фото, ни место съёмки из него. Не картинка — null.
 */
export async function avatarImage(value: unknown): Promise<string | null> {
  const base64 = typeof value === 'string' ? DATA_URL.exec(value)?.[1] : undefined
  if (!base64) return null
  try {
    const image = await sharp(Buffer.from(base64, 'base64'), { limitInputPixels: MAX_PIXELS })
      .resize(SIDE, SIDE, { fit: 'cover' })
      .flatten({ background: 'white' })
      .webp({ quality: 82 })
      .toBuffer()
    return `data:image/webp;base64,${image.toString('base64')}`
  } catch {
    return null
  }
}
