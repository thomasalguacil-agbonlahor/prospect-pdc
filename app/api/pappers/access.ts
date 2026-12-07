import { createHmac, timingSafeEqual } from "node:crypto";

const MAX_AGE_SECONDS = 6 * 60 * 60;

export function createTestTicket(siren: string, secret: string): string {
  const expiresAt = Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS;
  const signature = createHmac("sha256", secret).update(`${siren}:${expiresAt}`).digest("hex");
  return `${expiresAt}.${signature}`;
}

export function isValidTestTicket(siren: string, ticket: string, secret: string): boolean {
  const [expiresText, signature, extra] = ticket.split(".");
  if (!expiresText || !signature || extra !== undefined || !/^\d+$/.test(expiresText) || !/^[a-f0-9]{64}$/.test(signature)) return false;
  const expiresAt = Number(expiresText);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now || expiresAt > now + MAX_AGE_SECONDS) return false;
  const expected = createHmac("sha256", secret).update(`${siren}:${expiresAt}`).digest("hex");
  return timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(expected, "hex"));
}
