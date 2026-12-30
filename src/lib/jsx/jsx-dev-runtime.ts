// То же, что jsx-runtime.ts, для pnpm dev.
import * as react from 'react/jsx-dev-runtime'
import { withNbsp } from './props'

export type { JSX } from 'react/jsx-dev-runtime'
export const Fragment = react.Fragment

export const jsxDEV: typeof react.jsxDEV = (type, props, ...rest) =>
  react.jsxDEV(type, withNbsp(type, props), ...rest)
