import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cheapestSeat } from '../src/domain/companySeat.mjs'

const course = { title: 'Revit с нуля' }

test('цена места для организации: только открытая запись, самая низкая, без семинаров', () => {
  const launches = [
    { state: 'sale', companyPrice: 200, course },
    { state: 'reserve', companyPrice: 50, course },
    { state: 'sale', companyPrice: 60, course: { title: 'Семинар «Dynamo»' } },
    { state: 'sale', companyPrice: 120, course },
    { state: 'sale', companyPrice: null, course },
  ]
  assert.equal(cheapestSeat(launches), 120)
  assert.equal(cheapestSeat([{ state: 'reserve', companyPrice: 50, course }]), null)
})
