// Свой jsx-runtime (tsconfig.json → jsxImportSource): тот же React, но тексты страниц проходят через
// src/domain/nbsp.mjs — предлоги и числа не висят в конце строки. Одно место на весь сайт: и тексты
// в коде, и тексты из админки. Сервер и браузер считают одинаково, поэтому страница не «прыгает».
import * as react from 'react/jsx-runtime'
import { withNbsp } from './props'

export type { JSX } from 'react/jsx-runtime'
export const Fragment = react.Fragment

export const jsx: typeof react.jsx = (type, props, key) =>
  key === undefined
    ? react.jsx(type, withNbsp(type, props))
    : react.jsx(type, withNbsp(type, props), key)

export const jsxs: typeof react.jsxs = (type, props, key) =>
  key === undefined
    ? react.jsxs(type, withNbsp(type, props))
    : react.jsxs(type, withNbsp(type, props), key)
