import type { SVGProps } from 'react'

/**
 * Иконки брендов, которых нет в lucide-react. Нарисованы в стиле lucide:
 * сетка 24, линия 1.75, скруглённые концы, цвет через currentColor.
 */
type IconProps = SVGProps<SVGSVGElement> & { size?: 16 | 20 | 24 }

function Base({ size = 20, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  )
}

export function InstagramIcon(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.5 6.5h.01" />
    </Base>
  )
}

export function YoutubeIcon(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="m10 9 5 3-5 3z" />
    </Base>
  )
}

export function LinkedinIcon(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M8 10v7M8 7h.01M12 17v-7M12 13a3 3 0 0 1 6 0v4" />
    </Base>
  )
}

export function TelegramIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M21 4 3 11.5l6 2 2 6 3-4 4 3z" />
      <path d="m9 13.5 9-7.5" />
    </Base>
  )
}

export function FacebookIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M14.5 21v-7.5H17l.5-3h-3V8.75c0-.9.4-1.75 1.75-1.75H17.5V4.4A15 15 0 0 0 15 4.2c-2.6 0-4 1.55-4 4.3v2H8.5v3H11V21" />
    </Base>
  )
}

/** Настоящий знак WhatsApp (simple-icons, CC0), а не похожий контур: его узнают сразу. */
export function WhatsappIcon({ size = 20, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-1 -1 26 26"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  )
}

/*
 * Свои значки шапки (18.12.2026): контур цветом текста, бежевая заливка и одна красная деталь —
 * цвета логотипа. Заливка и красный — токены, поэтому тёмная тема меняет их сама.
 */
const FILL = 'var(--color-icon-fill)'
const MARK = 'var(--color-icon-mark)'

/** Луна с красной звездой — включить тёмную тему. */
export function MoonIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path fill={FILL} d="M20.2 14.6A8.6 8.6 0 1 1 10.1 3.7a7 7 0 0 0 10.1 10.9z" />
      <path
        fill={MARK}
        stroke="none"
        d="M17.2 3.2c.35 2.1 1.1 2.85 3.3 3.3-2.2.45-2.95 1.2-3.3 3.3-.35-2.1-1.1-2.85-3.3-3.3 2.2-.45 2.95-1.2 3.3-3.3z"
      />
    </Base>
  )
}

/** Солнце с красной серединой — включить светлую тему. */
export function SunIcon(props: IconProps) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="4.6" fill={MARK} stroke="none" />
      <path d="M12 2.6v1.9M12 19.5v1.9M2.6 12h1.9M19.5 12h1.9M5.35 5.35 6.7 6.7M17.3 17.3l1.35 1.35M18.65 5.35 17.3 6.7M6.7 17.3l-1.35 1.35" />
    </Base>
  )
}

/** Корзина-лукошко вместо тележки: раздел так и называется. */
export function BasketIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path fill={FILL} d="M4.4 11h15.2l-1.3 7.4a2.4 2.4 0 0 1-2.36 2H8.06a2.4 2.4 0 0 1-2.36-2z" />
      <path d="M6.8 11a5.2 7.4 0 0 1 10.4 0M3 11h18" />
      <path stroke={MARK} d="M9.3 14v3.4M12 14v3.4M14.7 14v3.4" />
    </Base>
  )
}

/** VK: буквы «VK» в скруглённом квадрате, как у остальных значков. */
export function VkIcon(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="2" y="2" width="20" height="20" rx="6" />
      <path d="M6.5 8.5c.4 3.9 2.6 7 6 7v-3c1.3.2 2.4 1.3 2.9 3H18c-.6-2-2-3.6-3.6-4.3 1.4-.8 2.6-2.4 3-4.2h-2.5c-.4 1.5-1.6 3-2.4 3.2V8.5h-2.5v5.6c-1.4-.4-2.8-2.4-3-5.6Z" />
    </Base>
  )
}

export const socialIcons = {
  instagram: InstagramIcon,
  facebook: FacebookIcon,
  youtube: YoutubeIcon,
  telegram: TelegramIcon,
  linkedin: LinkedinIcon,
  vk: VkIcon,
} as const

export const socialNames = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  youtube: 'YouTube',
  telegram: 'Telegram',
  linkedin: 'LinkedIn',
  vk: 'VK',
} as const
