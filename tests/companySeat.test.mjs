import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cheapestSeat } from '../src/domain/companySeat.mjs'

const course = { title: 'Revit с нуля' }

test('цена места: только открытая запись, самая низкая, без семинаров', () => {
  const launches = [
    { state: 'sale', listPrice: 200, course },
    { state: 'reserve', listPrice: 50, course },
    { state: 'sale', listPrice: 60, course: { title: 'Семинар «Dynamo»' } },
    { state: 'sale', listPrice: 120, course },
    { state: 'sale', listPrice: null, course },
  ]
  assert.equal(cheapestSeat(launches), 120)
  assert.equal(cheapestSeat([{ state: 'reserve', listPrice: 50, course }]), null)
})
