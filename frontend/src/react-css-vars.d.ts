// CSS custom properties in inline styles (style={{ '--p': 0.5 }}): the stylesheets read them.
import 'react'

declare module 'react' {
  interface CSSProperties {
    [name: `--${string}`]: string | number | undefined
  }
}
