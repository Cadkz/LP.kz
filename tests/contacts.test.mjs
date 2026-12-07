import assert from 'node:assert/strict'
import test from 'node:test'
import { safeUrl, telHref, toContacts, whatsappHref } from '../src/domain/contacts.mjs'

test('whatsappHref: номер в любом виде → wa.me, короткий — без ссылки', () => {
  assert.equal(whatsappHref('+7 (701) 924-78-80'), 'https://wa.me/77019247880')
  assert.equal(whatsappHref('123'), null)
  assert.equal(whatsappHref(null), null)
})

test('telHref: только цифры и плюс', () => {
  assert.equal(telHref('+7 (7172) 57-11-00'), 'tel:+77172571100')
  assert.equal(telHref(''), null)
})

test('safeUrl: только http и https', () => {
  assert.equal(
    safeUrl(' https://www.instagram.com/line_practic/ '),
    'https://www.instagram.com/line_practic/',
  )
  assert.equal(safeUrl('javascript:alert(1)'), null)
  assert.equal(safeUrl('t.me/cadkz'), null)
})

test('toContacts: пустые строки пропускаются, пустые настройки — пустые контакты', () => {
  const contacts = toContacts({
    phones: [
      { label: '8 (7172) 57-11-00', tel: '+77172571100' },
      { label: 'без номера', tel: '' },
    ],
    socials: [
      { network: 'instagram', url: 'https://www.instagram.com/line_practic/' },
      { network: 'vk', url: '' },
    ],
    email: '  ',
    whatsapp: '77019247880',
  })
  assert.deepEqual(contacts.phones, [
    { label: '8 (7172) 57-11-00', href: 'tel:+77172571100', mobile: false },
  ])
  assert.equal(contacts.callPhone?.label, '8 (7172) 57-11-00')
  assert.equal(contacts.socials.length, 1)
  assert.equal(contacts.email, null)
  assert.equal(contacts.whatsappHref, 'https://wa.me/77019247880')
  assert.deepEqual(toContacts(null).phones, [])
  assert.equal(toContacts(null).callPhone, null)
})

test('toContacts: «позвоните» — мобильный, даже если городской первый', () => {
  const contacts = toContacts({
    phones: [
      { label: '8 (7172) 57-11-00', tel: '+77172571100' },
      { label: '8 (701) 924-78-80', tel: '+77019247880' },
    ],
  })
  assert.equal(contacts.phones[0]?.label, '8 (7172) 57-11-00')
  assert.deepEqual(contacts.callPhone, {
    label: '8 (701) 924-78-80',
    href: 'tel:+77019247880',
    mobile: true,
  })
})
