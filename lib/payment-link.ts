export interface PaymentLinkDraft {
  plan_id: string;
  title: string;
  headline: string;
  logo_url: string;
  terms_url: string;
  cta_text: string;
  accent_color: string;
  redirect_url: string;
  collect_email: boolean;
  collect_discord: boolean;
}

export const PAYMENT_LINK_DEFAULTS = { cta_text: 'Pay with USDC', accent_color: '#111827' };

const isHttpsUrl = (value: string) => value.startsWith('https://') && URL.canParse(value);

/** Applies the same rules as `POST /payment-links`. Returns one message per invalid field. */
export function validatePaymentLink(draft: PaymentLinkDraft): Partial<Record<keyof PaymentLinkDraft, string>> {
  const errors: Partial<Record<keyof PaymentLinkDraft, string>> = {};
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(draft.plan_id)) {
    errors.plan_id = 'Must be a plan UUID.';
  }
  const title = draft.title.trim();
  if (title.length < 1 || title.length > 140) errors.title = 'Must be 1 to 140 characters.';
  if (draft.headline.trim().length > 160) errors.headline = 'Must be at most 160 characters.';
  if (draft.cta_text.trim().length > 80) errors.cta_text = 'Must be at most 80 characters.';
  if (!/^#[0-9a-f]{6}$/i.test(draft.accent_color)) errors.accent_color = 'Must look like #0F766E.';
  for (const field of ['logo_url', 'terms_url', 'redirect_url'] as const) {
    const value = draft[field].trim();
    if (value && !isHttpsUrl(value)) errors[field] = 'Must be a full https:// address.';
    else if (field !== 'redirect_url' && value.length > 2048) errors[field] = 'Must be at most 2048 characters.';
  }
  return errors;
}

/** The request body, without empty optional fields and values that match the defaults. */
export function paymentLinkBody(draft: PaymentLinkDraft): Record<string, string | boolean> {
  const body: Record<string, string | boolean> = { plan_id: draft.plan_id, title: draft.title.trim() };
  for (const field of ['headline', 'logo_url', 'terms_url', 'redirect_url'] as const) {
    if (draft[field].trim()) body[field] = draft[field].trim();
  }
  const cta = draft.cta_text.trim();
  if (cta && cta !== PAYMENT_LINK_DEFAULTS.cta_text) body.cta_text = cta;
  if (draft.accent_color !== PAYMENT_LINK_DEFAULTS.accent_color) body.accent_color = draft.accent_color;
  if (draft.collect_email) body.collect_email = true;
  if (draft.collect_discord) body.collect_discord = true;
  return body;
}

/** Black or white, whichever is easier to read on the colour (WCAG relative luminance). */
export function readableTextColor(hex: string): '#000000' | '#ffffff' {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000000' : '#ffffff';
}
