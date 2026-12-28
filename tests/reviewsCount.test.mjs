import assert from 'node:assert/strict'
import { test } from 'node:test'
import { courseReviewsText, reviewsText } from '../src/domain/reviewsCount.mjs'

test('склонение и число отзывов', () => {
  assert.equal(reviewsText(468), '468 отзывов')
  assert.equal(reviewsText(471), '471 отзыв')
  assert.equal(reviewsText(472), '472 отзыва')
})

test('на странице курса: свои отзывы отдельно, без своих — о центре', () => {
  assert.equal(courseReviewsText(468, 25), '468 отзывов, 25 — об этом курсе')
  assert.equal(courseReviewsText(468, 0), '468 отзывов о центре')
  assert.equal(courseReviewsText(0, 0), null)
})
