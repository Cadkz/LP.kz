'use client'

import { useState } from 'react'
import { AdminButton } from '../AdminButton/AdminButton'
import styles from './CabinetGuide.module.css'

const VIEW = '/api/admin/cabinet/view'

/**
 * Под переключателем кабинета: «Посмотреть как ученик» по почте или на примере (работает и при
 * выключенном кабинете) и короткая памятка, где что делать.
 */
export function CabinetGuide() {
  const [email, setEmail] = useState('')
  const open = (query: string) => window.open(`${VIEW}?${query}`, '_blank', 'noopener')
  return (
    <section className={styles.box} aria-label="Посмотреть как ученик">
      <h3 className={styles.title}>Посмотреть как ученик</h3>
      <p className={styles.note}>
        Откроется кабинет без входа по почте. Работает и при выключенном кабинете. Изменить в нём
        ничего нельзя.
      </p>
      <div className={styles.row}>
        <AdminButton onClick={() => open('example=1')}>Посмотреть пример</AdminButton>
        <AdminButton secondary onClick={() => open('example=empty')}>
          Пример: новичок без курсов
        </AdminButton>
        <label className={styles.field}>
          <span>или почта ученика</span>
          <input
            type="text"
            inputMode="email"
            autoComplete="off"
            value={email}
            placeholder="name@mail.kz"
            onChange={(event) => setEmail(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              // Enter не должен сохранять настройки вместо просмотра.
              event.preventDefault()
              if (email.trim()) open(new URLSearchParams({ email: email.trim() }).toString())
            }}
          />
        </label>
        <AdminButton
          secondary
          disabled={!email.trim()}
          onClick={() => open(new URLSearchParams({ email: email.trim() }).toString())}
        >
          Посмотреть
        </AdminButton>
      </div>
      <h3 className={styles.title}>Проверить вход и регистрацию</h3>
      <p className={styles.note}>
        Пока кабинет выключен, его видите только вы: откроется вход, как у обычного человека. На
        тестовом сайте код показан на экране, поэтому почту можно выдумать. Проверочных людей потом
        удалите: «Личный кабинет» →{' '}
        <a href="/admin/collections/students">«Кто зарегистрировался»</a>.
      </p>
      <div className={styles.row}>
        <AdminButton onClick={() => open('test=1')}>Проверить регистрацию</AdminButton>
      </div>
      <h3 className={styles.title}>Как это работает</h3>
      <ul className={styles.list}>
        <li>
          Группа: «Личный кабинет» → <a href="/admin/collections/study-groups">«Группы и записи»</a>
          . Появляется с первой оплатой или кнопкой «Создать группу в личном кабинете» в «Датах
          групп».
        </li>
        <li>Уроки заводятся сами по дням группы. Вписать нужно ссылку Zoom, потом — запись.</li>
        <li>
          Оплатившие попадают в группу сами, остальных добавьте в группе: ФИО, почта, телефон.
        </li>
        <li>Сертификат: в группе, у каждого ученика — «Загрузить PDF».</li>
        <li>
          Бронь показывает курс и дни занятий. Ссылки Zoom и записи — после полной оплаты. Срок —
          год, потом остаётся сертификат.
        </li>
        <li>
          Регистрируется любой. Не видит свой курс — добавляет вторую почту или пишет менеджеру
          (придёт заявкой). Прежние курсы и сертификаты впишите в{' '}
          <a href="/admin/collections/students">его записи</a>.
        </li>
        <li>ФИО для сертификата ученик подтверждает сам — оно видно в группе под именем.</li>
        <li>
          Отменили оплату, вернули деньги или закрыли заказ — уроки закрываются сами. После возврата
          денег остаётся только сертификат, выданный за законченный курс.
        </li>
      </ul>
    </section>
  )
}
