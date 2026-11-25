/* Fork: web-push ships no types and adding @types would be a new dependency. The three calls the
 * api makes (server.ts), typed as web-push 4.0.0 documents them. */
declare module 'web-push' {
  export function generateVAPIDKeys(): { publicKey: string; privateKey: string };
  export function setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
  export function sendNotification(
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload?: string | Buffer | null,
    options?: Record<string, unknown>
  ): Promise<{ statusCode: number; body: string; headers: Record<string, string> }>;
}
