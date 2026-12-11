import type { AdminViewServerProps } from 'payload'
import { AssistantCheck } from '@/components/AssistantCheck/AssistantCheck'
import { assistantStatus } from '@/lib/assistant/check'
import { AdminPage } from '../AdminPage/AdminPage'
import styles from './AssistantCheckView.module.css'

/** Страница «Проверка Лайни» в админке (как «Проверка Кадди» на cad.kz): администратор и редактор. */
export function AssistantCheckView(props: AdminViewServerProps) {
  const status = assistantStatus()
  return (
    <AdminPage {...props} title="Проверка Лайни">
      {() => (
        <>
          <p className={styles.lead}>
            Типичные вопросы клиентов задаются Лайни по очереди — так же, как на сайте, с теми же
            правилами, расписанием, ценами и базой знаний. Разговоры не сохраняются и менеджерам не
            уходят. Под ответом — что Лайни искала в каталоге и расписании и какие цены получила,
            красным — на что посмотреть: цена не из расписания, «вопрос передан» до передачи, род о
            себе (нашёл/нашла), длинный ответ, больше одного вопроса.
          </p>
          <p className={status.mode === 'model' ? styles.on : styles.off}>
            <strong>{status.label}</strong>
          </p>
          {status.mode === 'off' ? (
            <p>
              Включите консультанта: впишите MODEL_API_KEY в настройках Vercel (Settings →
              Environment Variables) и сделайте Redeploy.
            </p>
          ) : (
            <AssistantCheck />
          )}
        </>
      )}
    </AdminPage>
  )
}
