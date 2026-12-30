import type { GlobalConfig, TextField } from 'payload'
import { isAdmin, isEditor } from '../access'

/** Строка реквизита: значение по умолчанию и подсказка под полем. */
const text = (
  name: string,
  label: string,
  required: boolean,
  defaultValue?: string,
  description?: string,
): TextField => ({
  name,
  label,
  type: 'text',
  required,
  ...(defaultValue ? { defaultValue } : {}),
  ...(description ? { admin: { description } } : {}),
})

/**
 * Реквизиты учебного центра для счёта на оплату (этап 4). Значения по умолчанию — со страницы
 * «Реквизиты» старого l-p.kz (about/essentials.php, 04.12.2026); Кбе, КНП и НДС там не указаны —
 * их подтверждает бухгалтерия. Пока не стоит галочка «Реквизиты проверены», покупателю на сайте
 * счёт не выдаётся (на тестовой копии — образец с пометкой).
 */
export const invoiceSettings: GlobalConfig = {
  slug: 'invoice-settings',
  label: 'Реквизиты для счёта',
  access: { read: isEditor, update: isAdmin },
  admin: {
    description:
      'Эти реквизиты печатаются в счёте на оплату, который сайт выдаёт организациям при оформлении заказа. Сверьте их с бухгалтерией и поставьте галочку «Реквизиты проверены».',
  },
  fields: [
    {
      name: 'confirmed',
      label: 'Реквизиты проверены бухгалтерией — выдавать счёт на сайте',
      type: 'checkbox',
      defaultValue: false,
    },
    text('name', 'Наименование', true, 'ТОО «Лайн-Практик»'),
    {
      type: 'row',
      fields: [
        text('bin', 'БИН', true, '061040001127'),
        text('director', 'Руководитель (подпись в счёте)', true, 'Четверня С. С.'),
      ],
    },
    {
      name: 'address',
      label: 'Юридический адрес',
      type: 'textarea',
      required: true,
      defaultValue:
        'Республика Казахстан, 010000, г. Астана, район Байқоңыр, ул. Пушкина, 6/1, ВП-1',
    },
    {
      type: 'row',
      fields: [text('bank', 'Банк', true, 'АО «Kaspi Bank»'), text('bik', 'БИК', true, 'CASPKZKA')],
    },
    {
      type: 'row',
      fields: [
        text('iik', 'ИИК (IBAN)', true, 'KZ40722S000008434533'),
        text('kbe', 'Кбе', true, '17', 'Код бенефициара.'),
        text('knp', 'КНП', false, '859', 'Код назначения платежа. Пусто — не печатается.'),
      ],
    },
    {
      name: 'vat',
      label: 'НДС',
      type: 'select',
      required: true,
      defaultValue: 'included',
      options: [
        { label: 'НДС включён в цену (без ставки)', value: 'included' },
        { label: 'Без НДС', value: 'none' },
        { label: 'НДС 16 %, включён в цену', value: '16' },
      ],
    },
    {
      name: 'note',
      label: 'Строка под суммой',
      type: 'textarea',
      defaultValue:
        'Оплата счёта означает согласие с условиями договора публичной оферты (l-p.kz). Место в группе закрепляется после поступления оплаты.',
    },
  ],
}
