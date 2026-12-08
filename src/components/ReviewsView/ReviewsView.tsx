import type { getReviewsPage } from '@/lib/reviews'
import { ButtonLink } from '../Button/Button'
import { EmptyState } from '../EmptyState/EmptyState'
import { ReviewCourses } from '../ReviewCourses/ReviewCourses'
import { ReviewList } from '../ReviewList/ReviewList'
import styles from './ReviewsView.module.css'

type Data = Awaited<ReturnType<typeof getReviewsPage>>

/** Список отзывов страницы «Отзывы»: заголовок, строка курсов, отзывы; выбран курс — ссылка на него. */
export function ReviewsView({ data }: { data: Data }) {
  return (
    <section aria-labelledby="reviews-list">
      <h2 id="reviews-list" className={styles.title}>
        {data.current ? `Отзывы о курсе «${data.current.title}»` : 'Отзывы о курсах'}
      </h2>
      <ReviewCourses
        courses={data.courses}
        current={data.current?.slug ?? null}
        total={data.total}
      />
      {data.reviews.length ? (
        <ReviewList reviews={data.reviews} showCourse={!data.current} />
      ) : (
        <EmptyState
          text="Отзывы скоро появятся."
          actions={
            <ButtonLink href="/courses" size="sm">
              Каталог курсов
            </ButtonLink>
          }
        />
      )}
      {data.current && (
        <p className={styles.course}>
          <ButtonLink href={`/courses/${data.current.slug}`} variant="outline" size="sm">
            Подробнее о курсе
          </ButtonLink>
        </p>
      )}
    </section>
  )
}
