// The Capacitor packages are not installed in this web-only fork (FORK.md): Vite resolves them to
// the stand-ins in web-only/capacitor/. These are the parts of their API the typed code names, so
// phone code that never runs in the browser still typechecks without the packages.

interface CapacitorListenerHandle {
  remove(): Promise<void>
}

declare module '@capacitor/core' {
  export const Capacitor: {
    isNativePlatform(): boolean
    getPlatform(): string
    isPluginAvailable(name: string): boolean
    convertFileSrc(src: string): string
  }
  /** A native plugin by name. The caller says which methods it expects. */
  export function registerPlugin<T = unknown>(name: string): T
  export const CapacitorHttp: {
    request(options: {
      url: string
      method?: string
      headers?: Record<string, string>
      data?: unknown
      responseType?: string
      connectTimeout?: number
      readTimeout?: number
    }): Promise<{ status: number; data: unknown; headers?: Record<string, string> }>
  }
}

declare module '@capacitor/app' {
  export const App: {
    addListener(event: string, listener: (event: any) => unknown): Promise<CapacitorListenerHandle>
    exitApp(): Promise<void>
  }
}

declare module '@aparajita/capacitor-secure-storage' {
  export const SecureStorage:
    | {
        get(key: string): Promise<unknown>
        set(key: string, value: unknown): Promise<void>
        remove(key: string): Promise<unknown>
      }
    | undefined
}

interface Window {
  /** Set by the native shells before the page runs; absent in a browser. */
  Capacitor?: { isNativePlatform?(): boolean; getPlatform?(): string }
}
