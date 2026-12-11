// Голосовой ввод: подсказки модели расшифровки именно для l-p.kz — о чём разговор и какие названия
// звучат. Перенесено с cad.kz (11.12.2026): там этот файл — про программы и оборудование.

/** Названия, которые модель должна писать правильно (латиницей, как у производителя). */
export const VOICE_KEYWORDS = [
  'Лайн-Практик',
  'Лайни',
  'Autodesk',
  'AutoCAD',
  'Revit',
  'Civil 3D',
  'Navisworks',
  'Inventor',
  'Fusion',
  '3ds Max',
  'SCAD Office',
  'ЛИРА-САПР',
  'nanoCAD',
  'Renga',
  'Tekla',
  'Dynamo',
  'BIM',
  'Zoom',
  'Kaspi',
  'Halyk',
  'ACP',
  'ACE',
]

/** Короткое описание разговора на языке интерфейса: модель точнее слышит термины. */
export const VOICE_PROMPTS = {
  ru: 'Клиент спрашивает консультанта учебного центра Лайн-Практик о курсах AutoCAD, Revit, Civil 3D и других программ, датах групп, цене, рассрочке Kaspi и сертификате.',
  kk: 'Клиент Лайн-Практик оқу орталығының кеңесшісінен AutoCAD, Revit, Civil 3D курстары, топ күндері, бағасы, Kaspi бөліп төлеу және сертификат туралы сұрайды.',
  en: 'A customer asks the Line-Praktik training center consultant about AutoCAD, Revit and Civil 3D courses, group dates, price, Kaspi installments and the certificate.',
}
