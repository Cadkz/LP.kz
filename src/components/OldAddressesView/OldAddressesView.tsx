import type { AdminViewServerProps } from 'payload'
import { formatDateTime } from '@/lib/format'
import { loadState } from '@/lib/integrations'
import { OLD_ADDRESSES_KEY, type OldAddressesState, type OldAddressRow } from '@/lib/oldAddresses'
import { AdminAction } from '../AdminAction/AdminAction'
import { AdminPage, adminPageStyles as styles } from '../AdminPage/AdminPage'
import { AdminTable } from '../AdminTable/AdminTable'

const HOW_LABELS: Record<OldAddressRow['how'], string> = {
  rule: 'Общая страница — проверьте',
  manual: 'Из «Перенаправлений»',
  record: 'Найдена та же запись',
  same: 'Тот же адрес',
}

/** Ссылка на страницу нового сайта (внешний адрес — как есть). */
function Target({ to }: { to: string }) {
  return (
    <a href={to} target="_blank" rel="noreferrer">
      {to}
    </a>
  )
}

/**
 * «Старые адреса» в админке: куда ведёт каждый адрес старого l-p.kz из его карты сайта.
 * Список читает сервер сайта, результат хранится (после переезда старой карты уже не будет).
 */
export async function OldAddressesView(props: AdminViewServerProps) {
  return (
    <AdminPage {...props} title="Старые адреса">
      {async ({ payload }) => {
        const state = await loadState<OldAddressesState>(payload, OLD_ADDRESSES_KEY).catch(
          () => null,
        )
        const rows = state?.rows ?? []
        const count = (how: OldAddressRow['how']) => rows.filter((row) => row.how === how).length
        return (
          <>
            <p className={styles.lead}>
              Адреса старого l-p.kz, которые знают Google и Яндекс, после переезда ведут на новые
              страницы: курс — на тот же курс, тренер — на его резюме, новость — на ту же новость,
              тема каталога — на каталог с этим фильтром. Поисковики переносят позиции старой
              страницы на новую. Кнопка читает карту старого сайта и показывает, куда ведёт каждый
              адрес.
            </p>
            <p className={styles.note}>
              «Общая страница» — для адреса не нашлось своей записи (например, курса уже нет), и он
              ведёт в каталог, список тренеров или новостей. Если нужно на конкретную страницу —
              добавьте его в «Настройки и связи» → «Перенаправления».
            </p>
            {state && (
              <ul className={styles.facts}>
                <li>Проверено {formatDateTime(state.at)} —</li>
                <li>адресов: {rows.length}</li>
                <li>своя запись: {count('record')}</li>
                <li>из «Перенаправлений»: {count('manual')}</li>
                <li>общая страница: {count('rule')}</li>
              </ul>
            )}
            {state?.note && <p className={styles.note}>{state.note}</p>}
            <AdminAction
              url="/api/admin/old-addresses"
              action="check"
              label="Проверить старые адреса"
              busyLabel="Проверяю… (до минуты)"
            />
            <AdminTable
              id="old-addresses"
              title="Куда ведут старые адреса"
              head={['Старый адрес', 'Новый адрес', 'Как найдено']}
              rows={rows.map((row) => [
                `l-p.kz${row.from}`,
                <Target key="to" to={row.to} />,
                HOW_LABELS[row.how],
              ])}
              empty="Ещё не проверяли — нажмите «Проверить старые адреса»."
            />
          </>
        )
      }}
    </AdminPage>
  )
}
