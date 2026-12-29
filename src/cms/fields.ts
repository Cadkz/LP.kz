import type {
  Field,
  NumberField,
  SelectField,
  TextareaFieldValidation,
  TextField,
  TextFieldSingleValidation,
} from 'payload'
import { text, textarea } from 'payload/shared'

/** Язык, на котором заполняется сайт; казахский и английский — переводы (этап 9). */
export const DEFAULT_LOCALE = 'ru'

/** Русская версия (или все языки сразу) — только она обязательна. */
const isDefaultLocale = (locale: string | null | undefined) =>
  !locale || locale === DEFAULT_LOCALE || locale === 'all'

const textInRussian: TextFieldSingleValidation = (value, options) =>
  text(value, { ...options, required: isDefaultLocale(options.req.locale) })

const textareaInRussian: TextareaFieldValidation = (value, options) =>
  textarea(value, { ...options, required: isDefaultLocale(options.req.locale) })

/**
 * Текст с переводом (как на cad.kz): у поля версии на русском, казахском и английском,
 * обязательно оно только по-русски — пустой перевод на сайте заменяется русским текстом.
 * Языки заложены сразу, чтобы на этапе переводов не перестраивать базу.
 */
export function translated(field: Field): Field {
  if (field.type === 'text' && !field.hasMany) {
    if (!field.required) return { ...field, localized: true }
    return { ...field, localized: true, validate: textInRussian }
  }
  if (field.type === 'textarea') {
    if (!field.required) return { ...field, localized: true }
    return { ...field, localized: true, validate: textareaInRussian }
  }
  return field
}

/**
 * Переводы во всём наборе полей (контакты и подвал): каждый текст получает версии по языкам,
 * кроме полей из skip — ссылок, телефонов, почты. Группы и массивы обходятся вглубь.
 */
export function translateTexts(fields: Field[], skip: ReadonlySet<string>): Field[] {
  return fields.map((field) => {
    if (field.type === 'text' || field.type === 'textarea')
      return skip.has(field.name) ? field : translated(field)
    if (
      field.type === 'group' ||
      field.type === 'array' ||
      field.type === 'row' ||
      field.type === 'collapsible'
    )
      return { ...field, fields: translateTexts(field.fields, skip) }
    return field
  })
}

export function textField(name: string, label: string, required = false): Field {
  return { name, label, type: 'text', required }
}

const MONEY = '/components/AdminMoney/AdminMoney'

/**
 * Сумма, которую пишет только сервер (заказы, оплаты): в карточке и списке — «229 680», а не «229680». Для
 * сумм, которые вписывает сотрудник, — обычное поле числа.
 */
export function moneyField(
  name: string,
  label: string,
  { required = false, admin = {} }: { required?: boolean; admin?: NumberField['admin'] } = {},
): Field {
  return {
    name,
    label,
    type: 'number',
    required,
    admin: {
      ...admin,
      components: { Field: `${MONEY}#MoneyField`, Cell: `${MONEY}#MoneyCell`, ...admin.components },
    },
  }
}

export function slugField(label = 'Адрес'): TextField {
  return { name: 'slug', label, type: 'text', unique: true, required: true, index: true }
}

/** Заголовок и описание для поисковиков. Пусто — берутся название и анонс. */
export function seoField(): Field {
  return {
    name: 'seo',
    label: 'Для поисковиков',
    type: 'group',
    admin: {
      description:
        'Пусто — берутся название и короткое описание. Title до 60 знаков, description до 160.',
    },
    fields: [
      translated({ name: 'title', label: 'Заголовок вкладки (title)', type: 'text' }),
      translated({
        name: 'description',
        label: 'Описание в поиске (description)',
        type: 'textarea',
      }),
    ],
  }
}

/** Поля для повторяемого переноса со старого l-p.kz (этап 1): ключ и прежний адрес для редиректа. */
export const legacyFields: Field[] = [
  { name: 'legacyKey', label: 'Уникальный ключ переноса', type: 'text', unique: true, index: true },
  textField('legacyUrl', 'Прежний адрес'),
]

/** Служебные поля переноса: свёрнуты во вкладке «SEO», обычно менять не нужно. */
export const legacyCollapsed: Field = {
  type: 'collapsible',
  label: 'Служебное: перенос со старого сайта',
  admin: {
    initCollapsed: true,
    description: 'Заполняется при переносе со старого сайта. Обычно менять не нужно.',
  },
  fields: legacyFields,
}

/** «Активность: да / нет» (как на cad.kz). Значения в базе — черновик / опубликовано. */
export function activityField(what: string): SelectField {
  return {
    name: 'status',
    label: 'Активность',
    type: 'select',
    defaultValue: 'draft',
    required: true,
    options: [
      { label: 'Нет', value: 'draft' },
      { label: 'Да', value: 'published' },
    ],
    admin: {
      position: 'sidebar',
      description: `Нет — ${what} не показывается на сайте (черновик).`,
    },
  }
}

/**
 * Поле «Текст» — как на cad.kz: хранится разметкой сайта (абзацы через пустую строку, «## » —
 * раздел, «- » — список, «![](адрес)» — картинка; src/lib/richText.ts), правится визуальным
 * редактором (BodyEditor) или в режиме HTML. HTML на сайт не попадает.
 */
export function bodyField(description: string): Field {
  return translated({
    name: 'body',
    label: 'Текст',
    type: 'textarea',
    // Payload по умолчанию режет текст на 40 000 знаков, а длинные страницы старого сайта больше.
    maxLength: 300_000,
    admin: { description, components: { Field: BODY_EDITOR } },
  })
}

/** Свой редактор поля «Текст» из cad.kz: визуальный и HTML (src/components/BodyEditor). */
const BODY_EDITOR = '/components/BodyEditor/BodyEditor#BodyEditor'
