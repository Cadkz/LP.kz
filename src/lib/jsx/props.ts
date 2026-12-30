import { Fragment } from 'react/jsx-runtime'
import { nbsp } from '@/domain/nbsp.mjs'

/** Здесь пробелы трогать нельзя: код, служебные данные и поле, которое человек правит. */
const AS_IS = new Set(['textarea', 'script', 'style', 'code', 'pre', 'title', 'option'])

const text = (child: unknown): unknown => (typeof child === 'string' ? nbsp(child) : child)

/** Тексты внутри обычного тега (p, h2, li, a…) и фрагмента — с неразрывными пробелами; компоненты — как есть. */
export function withNbsp<Props>(type: unknown, props: Props): Props {
  const tag = typeof type === 'string' && !AS_IS.has(type)
  if (!tag && type !== Fragment) return props
  if (typeof props !== 'object' || props === null || !('children' in props)) return props
  const { children } = props
  if (typeof children === 'string') {
    const next = nbsp(children)
    return next === children ? props : { ...props, children: next }
  }
  if (!Array.isArray(children) || !children.some((child) => typeof child === 'string')) return props
  return { ...props, children: children.map(text) }
}
