import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Страница «Реквизиты» (аудит 28.12.2026, № 46): «в шапке сайте», ссылки заглавными буквами и оплата по
 * QR-коду, которой в правилах оплаты нет. Меняется только текст под реквизитами; названия, номера, адреса и
 * счёт — ни знака. Способы — как на странице «Правила оплаты». Текст уже правили в админке — не трогаем.
 */
const OLD_START = 'Вы можете произвести оплату:'
const OLD_END = '[ПРАВИЛА ВОЗВРАТА ПРИ ОПЛАТЕ КАРТОЙ](/about/refund)'

const TEXT = `## Как оплатить

- Частным лицам: картой на сайте, по счёту в приложении Kaspi.kz или в рассрочку Kaspi.
- Организациям: по счёту с расчётного счёта или картой на сайте.

Подробно — в [правилах оплаты](/about/payment) и [правилах возврата](/about/refund). Как мы храним личные данные — в [политике конфиденциальности](/about/privacy-policy).

## Счёт и договор

Счёт для организации сайт готовит при оформлении заказа. Нужен договор или другие документы — обратитесь к менеджеру: телефоны и почта на странице [«Контакты»](/contacts).`

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(
    sql`update pages_locales l
        set body = replace(
          left(l.body, position(${OLD_START}::text in l.body) - 1) || ${TEXT}::text,
          '## Реквизиты компании:', '## Реквизиты компании')
        from pages p
        where p.id = l._parent_id and p.slug = 'requisites' and l._locale = 'ru'
          and position(${OLD_START}::text in l.body) > 0
          and rtrim(l.body, E' \n\r') like ${`%${OLD_END}`}`,
  )
}

/** Прежний текст с ошибками не возвращаем. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
