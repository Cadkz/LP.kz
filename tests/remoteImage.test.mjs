import assert from 'node:assert/strict'
import test from 'node:test'
import { isOwnImage, remoteImageName, remoteImageUrl } from '../src/domain/remoteImage.mjs'

const site = 'https://cad-kz.vercel.app'

test('isOwnImage: «Медиа» сайта и хранилища — свои, остальное чужое', () => {
  assert.equal(isOwnImage('/api/media/file/a.png', site), true)
  assert.equal(isOwnImage(`${site}/api/media/file/a.png`, site), true)
  assert.equal(isOwnImage('https://abc.public.blob.vercel-storage.com/a.png', site), true)
  assert.equal(isOwnImage('data:image/png;base64,AAAA', site), true)
  assert.equal(isOwnImage('https://www.autodesk.com/img/autocad.jpg', site), false)
  assert.equal(isOwnImage('https://cad.kz/upload/iblock/a.jpg', site), false)
})

test('remoteImageUrl: только обычные сайты по http(s)', () => {
  assert.equal(remoteImageUrl('https://www.autodesk.com/a.jpg'), 'https://www.autodesk.com/a.jpg')
  assert.equal(remoteImageUrl('http://cad.kz/upload/a.png'), 'http://cad.kz/upload/a.png')
  for (const bad of [
    'ftp://example.com/a.jpg',
    'http://localhost/a.jpg',
    'http://127.0.0.1/a.jpg',
    'http://169.254.169.254/latest',
    'http://[::1]/a.jpg',
    'http://intranet/a.jpg',
    'https://user:pass@example.com/a.jpg',
    'https://example.com:8080/a.jpg',
    'https://db.internal/a.jpg',
    'не адрес',
    42,
  ])
    assert.equal(remoteImageUrl(bad), null, String(bad))
})

test('remoteImageName: имя из адреса, расширение по типу', () => {
  assert.equal(
    remoteImageName('https://x.com/img/AutoCAD%202027.webp?w=800', 'image/png'),
    'AutoCAD-2027.png',
  )
  assert.equal(remoteImageName('https://x.com/', 'image/jpeg'), 'kartinka.jpg')
  assert.equal(remoteImageName('https://x.com/photo', 'image/webp'), 'photo.webp')
})
