import Image from 'next/image'
import logo from '../../../public/images/brand/lp-logo-red.png'
import icon from '../../app/icon.png'

/** Логотип центра на странице входа в админку. */
export function AdminLogo() {
  return <Image src={logo} alt="Лайн-Практик" width={210} priority />
}

/** Значок в углу админки — ведёт на рабочий стол. */
export function AdminIcon() {
  return <Image src={icon} alt="Рабочий стол" width={20} height={20} />
}
