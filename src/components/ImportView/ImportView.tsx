import type { AdminViewServerProps, Payload } from 'payload'
import { formatDateTime } from '@/lib/format'
import { loadState } from '@/lib/integrations'
import { AdminPage, adminPageStyles as styles } from '../AdminPage/AdminPage'
import { ImportRun } from '../ImportRun/ImportRun'

type ImportState = { at: string; message: string; errors: string[]; finished: boolean }

const COUNTED = [
  ['courses', 'Курсы'],
  ['trainers', 'Тренеры'],
  ['publications', 'Новости'],
  ['course-topics', 'Темы'],
  ['software', 'Программы'],
  ['reviews', 'Отзывы'],
] as const

async function counts(payload: Payload) {
  return Promise.all(
    COUNTED.map(async ([collection, label]) => {
      const { totalDocs } = await payload.count({
        collection,
        where: { legacyKey: { exists: true } },
        overrideAccess: true,
      })
      return `${label}: ${totalDocs}`
    }),
  )
}

/**
 * «Перенос со старого сайта»: курсы с описаниями и программой, тренеры с резюме, темы и программы,
 * новости, «О центре», оферта, реквизиты. Страницы l-p.kz читает сервер сайта.
 */
export async function ImportView(props: AdminViewServerProps) {
  return (
    <AdminPage {...props} title="Перенос со старого сайта">
      {async ({ payload }) => {
        const [state, numbers] = await Promise.all([
          loadState<ImportState>(payload, 'legacy-import').catch(() => null),
          counts(payload),
        ])
        return (
          <>
            <p className={styles.lead}>
              Сайт сам читает страницы старого l-p.kz и переносит: темы и программы каталога, курсы
              с описанием, программой и длительностью, тренеров с фото и резюме, новости, «О
              центре», договор-оферту и реквизиты, отзывы слушателей с привязкой к курсам. В конце
              читает расписание, чтобы запуски связались с курсами и тренерами. Займёт несколько
              минут.
            </p>
            <p className={styles.note}>
              Перенос можно повторять: записи узнаются по ключу переноса и обновляются, а не
              дублируются. Повторный перенос заменяет тексты (описание курса, резюме, новость,
              страницу), но не трогает активность, адреса, своё фото и обложку, «Коротко для
              карточки», темы и программы курса, если они уже заполнены. Картинки пока остаются
              ссылками на старый сайт — в «Медиа» переедут, когда подключим хранилище. Кнопка
              «Перенести только отзывы» переносит одни отзывы — меньше минуты.
            </p>
            <ul className={styles.facts}>
              <li>Уже перенесено —</li>
              {numbers.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {state && (
              <p className={styles.note}>
                Последний перенос: {formatDateTime(state.at)} — {state.message}
                {state.finished ? ' Закончен.' : ' Не закончен: нажмите кнопку ещё раз.'}
              </p>
            )}
            <ImportRun />
          </>
        )
      }}
    </AdminPage>
  )
}
