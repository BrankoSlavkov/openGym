// Vite replaces this identifier in builds; tests install its fallback on globalThis.
declare var __APP_VERSION__: string

declare module 'virtual:opengym-selector-css' {
  const css: string
  export default css
}
