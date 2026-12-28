import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cheapestSeat } from '../src/domain/companySeat.mjs'

test('цена места: только открытая запись, самая низкая', () => {
  const launches = [
    { state: 'sale', listPrice: 200 },
    { state: 'reserve', listPrice: 50 },
    { state: 'sale', listPrice: 120 },
    { state: 'sale', listPrice: null },
  ]
  assert.equal(cheapestSeat(launches), 120)
  assert.equal(cheapestSeat([{ state: 'reserve', listPrice: 50 }]), null)
})
