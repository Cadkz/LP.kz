import { plural } from '@/domain/homeStats.mjs'
import { type getReviewsPage, REVIEWS_STEP } from '@/lib/reviews'
import { ButtonLink } from '../Button/Button'
import { EmptyState } from '../EmptyState/EmptyState'
import { ReviewFilter } from '../ReviewFilter/ReviewFilter'
import { ReviewList } from '../ReviewList/ReviewList'
import styles from './ReviewsView.module.css'

type Data = Awaited<ReturnType<typeof getReviewsPage>>

/** Тот же отбор, но отзывов на экране больше. */
function moreHref(data: Data) {
  const params = new URLSearchParams()
  if (data.course) params.set('course', data.course.slug)
  else if (data.program) params.set('program', data.program.slug)
  if (data.sort !== 'new') params.set('sort', data.sort)
  params.set('show', String(data.reviews.length + REVIEWS_STEP))
  return `/reviews?${params}`
}

/** Отзывы страницы «Отзывы»: отбор, карточки, «Показать ещё»; выбран курс — ссылка на него. */
export function ReviewsView({ data }: { data: Data }) {
  const rest = data.found - data.reviews.length
  return (
    <section aria-labelledby="reviews-list">
      <h2 id="reviews-list" className="visually-hidden">
        {data.course ? `Отзывы о курсе «${data.course.title}»` : 'Список отзывов'}
      </h2>
      <ReviewFilter
        programs={data.programs}
        courses={data.courses}
        program={data.program?.slug ?? null}
        course={data.course?.slug ?? null}
        sort={data.sort}
        total={data.total}
      />
      {data.course && (
        <p className={styles.course}>
          <span className={styles.courseTitle}>{data.course.title}</span>
          <ButtonLink href={`/courses/${data.course.slug}`} size="sm">
            Программа и даты курса
          </ButtonLink>
        </p>
      )}
      {data.reviews.length ? (
        <ReviewList reviews={data.reviews} showCourse={!data.course} />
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
      {rest > 0 && (
        <p className={styles.more}>
          <ButtonLink href={moreHref(data)} variant="outline" scroll={false}>
            Показать ещё {Math.min(rest, REVIEWS_STEP)}
          </ButtonLink>
          <span className={styles.note}>
            {data.reviews.length} из {data.found}{' '}
            {plural(data.found, 'отзыва', 'отзывов', 'отзывов')}
          </span>
        </p>
      )}
    </section>
  )
}
