/** `+996 700 123 456` → `+996700123456`, the format phone auth expects. */
export const toE164 = (phone: string) => `+${phone.replace(/\D/g, '')}`;

/** `+996700123456` → `+996 700 123 456`. Anything that is not a Kyrgyz number is returned unchanged. */
export function formatPhone(e164: string): string {
  const digits = e164.replace(/\D/g, '');
  return digits.length === 12 && digits.startsWith('996')
    ? `+996 ${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9)}`
    : e164;
}
