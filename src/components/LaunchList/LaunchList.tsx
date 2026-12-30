import { trainerName } from '@/domain/trainerName.mjs'
import type { LaunchItem } from '@/lib/catalog'
import type { Photo } from '@/lib/trainers'
import { LaunchRow } from '../LaunchRow/LaunchRow'
import styles from './LaunchList.module.css'

type Props = {
  launches: LaunchItem[]
  /** Фото тренеров по адресу (getTrainerPhotos); нет — буквы имени. */
  photos?: Map<string, Photo>
  /** На странице тренера его имя в строке не нужно. */
  showTrainer?: boolean
  /** Сколько строк показать на телефоне (до 640 px), остальные — от 640 px. Пусто — все. */
  mobileLimit?: number
  /** Подпись «Время занятий — по Астане» под строками; в расписании это сказано над отбором. */
  zone?: boolean
}

/**
 * Группы строками-карточками (18.12.2026) — одни и те же в расписании, под календарём, на главной, у
 * тренера и в кабинете. Между строками воздух, а дата, курс, тренер, цена и кнопка стоят в соседних
 * строках друг под другом: глаз идёт по колонкам, а не читает подряд.
 */
export function LaunchList({
  launches,
  photos,
  showTrainer = true,
  mobileLimit,
  zone = false,
}: Props) {
  return (
    <>
      <ul className={styles.list}>
        {launches.map((launch, i) => {
          const name = launch.trainer?.title ?? launch.teacherName
          const slug = launch.trainer?.slug ?? null
          return (
            <LaunchRow
              key={launch.id}
              launch={launch}
              trainer={
                showTrainer && name
                  ? { name: trainerName(name), slug, photo: (slug && photos?.get(slug)) || null }
                  : null
              }
              className={
                mobileLimit !== undefined && i >= mobileLimit ? styles.desktopOnly : undefined
              }
            />
          )
        })}
      </ul>
      {zone && <p className={styles.zone}>Время занятий — по Астане.</p>}
    </>
  )
}
