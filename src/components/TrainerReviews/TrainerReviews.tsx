import type { HomeReview } from '@/lib/homePage'
import { ButtonLink } from '../Button/Button'
import { ReviewList } from '../ReviewList/ReviewList'
import styles from './TrainerReviews.module.css'

type Props = {
  reviews: HomeReview[]
  total: number
  /** Курсы тренера: один — ссылка ведёт на его отзывы и название курса в карточке не повторяем. */
  courses: { slug: string }[]
}

/**
 * Отзывы о курсах тренера на его странице (владелец 18.12.2026): подтягиваются сами по курсам,
 * которые он ведёт, новые сверху; под каждым — о каком курсе.
 */
export function TrainerReviews({ reviews, total, courses }: Props) {
  if (!reviews.length) return null
  const single = courses.length === 1 ? courses[0] : undefined
  return (
    <section className={styles.block} aria-labelledby="trainer-reviews">
      <div className={styles.head}>
        <h2 id="trainer-reviews" className={styles.title}>
          Отзывы о курсах тренера ({total})
        </h2>
        <ButtonLink href={single ? `/reviews?course=${single.slug}` : '/reviews'} variant="text">
          Все отзывы
        </ButtonLink>
      </div>
      <ReviewList reviews={reviews} showCourse={!single} />
    </section>
  )
}
