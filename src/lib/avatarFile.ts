/** Сторона фото, которое уходит на сервер: снимок с телефона в 5 МБ становится парой сотен КБ. */
const SIDE = 512

/**
 * Фото с устройства → квадрат JPEG строкой data:. По ширине берём середину, по высоте — ближе к верху:
 * на портретах лицо там. Поворот снимка с телефона браузер учитывает сам.
 */
export async function avatarFromFile(file: File): Promise<string> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const side = Math.min(image.width, image.height)
  const canvas = document.createElement('canvas')
  canvas.width = SIDE
  canvas.height = SIDE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('canvas')
  context.fillStyle = 'white'
  context.fillRect(0, 0, SIDE, SIDE)
  context.drawImage(
    image,
    (image.width - side) / 2,
    (image.height - side) / 4,
    side,
    side,
    0,
    0,
    SIDE,
    SIDE,
  )
  image.close()
  return canvas.toDataURL('image/jpeg', 0.9)
}
