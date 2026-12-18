import Image, { type StaticImageData } from 'next/image'
import certificate from '../../../public/images/mascot/laini-certificate.png'
import certificateBlink from '../../../public/images/mascot/laini-certificate-blink.png'
import certificateHalf from '../../../public/images/mascot/laini-certificate-half.png'
import emptyCart from '../../../public/images/mascot/laini-empty-cart.png'
import emptyCartBlink from '../../../public/images/mascot/laini-empty-cart-blink.png'
import emptyCartHalf from '../../../public/images/mascot/laini-empty-cart-half.png'
import greeting from '../../../public/images/mascot/laini-greeting.png'
import greetingBlink from '../../../public/images/mascot/laini-greeting-blink.png'
import greetingHalf from '../../../public/images/mascot/laini-greeting-half.png'
import head from '../../../public/images/mascot/laini-head.png'
import headBlink from '../../../public/images/mascot/laini-head-blink.png'
import headHalf from '../../../public/images/mascot/laini-head-half.png'
import idle from '../../../public/images/mascot/laini-idle.png'
import idleBlink from '../../../public/images/mascot/laini-idle-blink.png'
import idleHalf from '../../../public/images/mascot/laini-idle-half.png'
import laptop from '../../../public/images/mascot/laini-laptop.png'
import laptopBlink from '../../../public/images/mascot/laini-laptop-blink.png'
import laptopHalf from '../../../public/images/mascot/laini-laptop-half.png'
import notFound from '../../../public/images/mascot/laini-not-found.png'
import notFoundBlink from '../../../public/images/mascot/laini-not-found-blink.png'
import notFoundHalf from '../../../public/images/mascot/laini-not-found-half.png'
import present from '../../../public/images/mascot/laini-present.png'
import presentBlink from '../../../public/images/mascot/laini-present-blink.png'
import presentHalf from '../../../public/images/mascot/laini-present-half.png'
import recommend from '../../../public/images/mascot/laini-recommend.png'
import recommendBlink from '../../../public/images/mascot/laini-recommend-blink.png'
import recommendHalf from '../../../public/images/mascot/laini-recommend-half.png'
import search from '../../../public/images/mascot/laini-search.png'
import searchBlink from '../../../public/images/mascot/laini-search-blink.png'
import searchHalf from '../../../public/images/mascot/laini-search-half.png'
import sly from '../../../public/images/mascot/laini-sly.png'
import slyBlink from '../../../public/images/mascot/laini-sly-blink.png'
import slyHalf from '../../../public/images/mascot/laini-sly-half.png'
import success from '../../../public/images/mascot/laini-success.png'
import successBlink from '../../../public/images/mascot/laini-success-blink.png'
import successHalf from '../../../public/images/mascot/laini-success-half.png'
import think from '../../../public/images/mascot/laini-think.png'
import thinkBlink from '../../../public/images/mascot/laini-think-blink.png'
import thinkHalf from '../../../public/images/mascot/laini-think-half.png'
import styles from './Mascot.module.css'

/**
 * Позы Лайни (scripts/laini-images.py, исходники — «Загрузки\Лайни»). У каждой позы два слоя
 * того же размера, где видны только глаза: half — полуприкрыты, blink — закрыты. Они кладутся
 * поверх и на мгновение проявляются по очереди (моргание: полуприкрыты → закрыты → полуприкрыты).
 * Все позы, кроме think и laptop, смотрят влево — Лайни стоит справа от текста и смотрит на него.
 * think (думает, отражена) смотрит вправо, laptop (за ноутбуком) — на зрителя: обе — для окна
 * чата, где Лайни слева от сообщений.
 * idle — кнопка в углу экрана; greeting (машет лапой) — подсказка «Помочь выбрать курс?»;
 * sly (недовольная) — чат часто открывают и закрывают; head — шапка чата и кнопка на телефоне.
 * Для страниц сайта (пока не выведены): search — поиск без результатов, empty-cart — пустая
 * корзина, not-found — 404, success — после заявки, certificate — сертификат, present и
 * recommend — «посмотрите этот курс».
 */
const POSES = {
  idle: { src: idle, half: idleHalf, blink: idleBlink },
  greeting: { src: greeting, half: greetingHalf, blink: greetingBlink },
  think: { src: think, half: thinkHalf, blink: thinkBlink },
  sly: { src: sly, half: slyHalf, blink: slyBlink },
  laptop: { src: laptop, half: laptopHalf, blink: laptopBlink },
  present: { src: present, half: presentHalf, blink: presentBlink },
  recommend: { src: recommend, half: recommendHalf, blink: recommendBlink },
  search: { src: search, half: searchHalf, blink: searchBlink },
  'empty-cart': { src: emptyCart, half: emptyCartHalf, blink: emptyCartBlink },
  'not-found': { src: notFound, half: notFoundHalf, blink: notFoundBlink },
  success: { src: success, half: successHalf, blink: successBlink },
  certificate: { src: certificate, half: certificateHalf, blink: certificateBlink },
  head: { src: head, half: headHalf, blink: headBlink },
} satisfies Record<string, { src: StaticImageData; half: StaticImageData; blink: StaticImageData }>

export type MascotPose = keyof typeof POSES
export type MascotSize = 'head' | 'icon' | 'avatar' | 'launcher' | 'xs' | 'sm' | 'md' | 'lg'

/** Наибольшая высота показа в px — как токены --icon-box, --mascot-*; по ней браузер берёт файл 1x/2x. */
const HEIGHT: Record<MascotSize, number> = {
  head: 32,
  icon: 40,
  avatar: 64,
  launcher: 96,
  xs: 96,
  sm: 120,
  md: 160,
  lg: 240,
}

type Props = {
  pose: MascotPose
  size?: MascotSize
  /** На первом экране (404) — грузить сразу, а не по прокрутке. */
  eager?: boolean
  /** Своя реакция на наведение (наклон и лишнее моргание). false — реакцию задаёт родитель. */
  hover?: boolean
  /**
   * Участвует в правиле «на экране одна Лайни» (LainiStage): пока видна другая Лайни, эта прячется.
   * По умолчанию — все Лайни страниц, кроме головы-значка в кнопках. false — Лайни окна чата,
   * угла экрана (их показ решают сами окно и кнопка) и витрины поз /laini.
   */
  stage?: boolean
  className?: string
}

/**
 * Лайни — персонаж «Лайн-Практик», ИИ-консультант (компонент Кадди с cad.kz).
 * Картинка декоративная: смысл несут заголовок и текст рядом, скринридер её пропускает.
 * Появляется один раз, моргает раз в несколько секунд и при наведении; при prefers-reduced-motion — без движения.
 */
export function Mascot({
  pose,
  size = 'md',
  eager = false,
  hover = true,
  stage = pose !== 'head',
  className,
}: Props) {
  const { src, half, blink } = POSES[pose]
  const height = HEIGHT[size]
  const width = Math.round((src.width * height) / src.height)
  const loading = eager ? 'eager' : 'lazy'
  const classes = [styles.mascot, styles[size], hover && styles.hover, className]
    .filter(Boolean)
    .join(' ')
  return (
    <span className={classes} aria-hidden="true" data-laini={stage ? 'stage' : undefined}>
      <span className={styles.pose}>
        <Image
          src={src}
          alt=""
          width={width}
          height={height}
          loading={loading}
          className={styles.figure}
        />
        <Image
          src={half}
          alt=""
          width={width}
          height={height}
          loading={loading}
          className={styles.half}
        />
        <Image
          src={blink}
          alt=""
          width={width}
          height={height}
          loading={loading}
          className={styles.blink}
        />
      </span>
    </span>
  )
}
