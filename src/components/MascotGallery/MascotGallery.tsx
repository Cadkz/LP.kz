import { Mascot, type MascotPose, type MascotSize } from '../Mascot/Mascot'
import styles from './MascotGallery.module.css'

type Item = { pose: MascotPose; size: MascotSize; title: string; source: string; where: string }

/** Позы Лайни с тем размером, в каком они стоят (или будут стоять) на сайте. */
const ITEMS: Item[] = [
  {
    pose: 'idle',
    size: 'md',
    title: 'Сидит в гарнитуре',
    source: 'Лайни 1',
    where: 'Кнопка консультанта в правом нижнем углу (от 640 px)',
  },
  {
    pose: 'greeting',
    size: 'md',
    title: 'Машет лапой',
    source: 'Лайни 2',
    where: 'Угол экрана: подсказка «Помочь выбрать курс?» раз за посещение',
  },
  {
    pose: 'think',
    size: 'md',
    title: 'Думает',
    source: 'Лайни 3, отражена',
    where: 'Окно чата: ждёт ответа (смотрит вправо, на сообщения)',
  },
  {
    pose: 'laptop',
    size: 'md',
    title: 'За ноутбуком',
    source: 'Лайни 5',
    where: 'Окно чата: приветствие; ответ готовится дольше 8 секунд',
  },
  {
    pose: 'head',
    size: 'avatar',
    title: 'Голова',
    source: 'Лайни голова',
    where: 'Шапка окна чата; кнопка в шапке сайта на телефоне',
  },
  {
    pose: 'sly',
    size: 'md',
    title: 'Недовольная',
    source: 'Лайни 4',
    where: 'Пасхалка: чат открыли 3 раза за 8 секунд',
  },
  {
    pose: 'present',
    size: 'md',
    title: 'Показывает лапой',
    source: 'Лайни 6',
    where: 'Запас: «посмотрите этот курс», баннеры',
  },
  {
    pose: 'recommend',
    size: 'md',
    title: 'Советует',
    source: 'Лайни 7',
    where: 'Запас: подбор курса, похожие курсы',
  },
  {
    pose: 'search',
    size: 'md',
    title: 'С лупой',
    source: 'Лайни 8',
    where: 'Поиск и фильтр каталога без результатов — следующим шагом',
  },
  {
    pose: 'empty-cart',
    size: 'md',
    title: 'С пустой корзинкой',
    source: 'Лайни 9',
    where: 'Пустая корзина — следующим шагом',
  },
  {
    pose: 'not-found',
    size: 'lg',
    title: 'С картой',
    source: 'Лайни 10',
    where: 'Страница 404 — следующим шагом',
  },
  {
    pose: 'success',
    size: 'md',
    title: 'Ура',
    source: 'Лайни 11',
    where: 'После отправленной заявки или заказа — следующим шагом',
  },
  {
    pose: 'certificate',
    size: 'md',
    title: 'С сертификатом',
    source: 'Лайни 12',
    where: 'Блок «Сертификат» на странице курса, «Документы центра»',
  },
]

/** Служебная витрина поз Лайни для тестового сайта: проверить вид и моргание. */
export function MascotGallery() {
  return (
    <ul className={styles.list}>
      {ITEMS.map((item) => (
        <li key={item.pose} className={styles.item}>
          <div className={styles.stage}>
            <Mascot pose={item.pose} size={item.size} stage={false} />
          </div>
          <p className={styles.title}>{item.title}</p>
          <p className={styles.where}>{item.where}</p>
          <p className={styles.source}>
            {item.source} · laini-{item.pose}
          </p>
        </li>
      ))}
    </ul>
  )
}
