// Build-time constants (vite.config.ts `define`).
declare const __APP_VERSION__: string

declare module 'virtual:opengym-selector-css' {
  const css: string
  export default css
}
