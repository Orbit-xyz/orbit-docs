import { describe, expect, it } from 'vitest';
import { type PaymentLinkDraft, paymentLinkBody, readableTextColor, validatePaymentLink } from './payment-link';

const draft: PaymentLinkDraft = {
  plan_id: '7c1e2d4a-0f6b-4a8e-9d51-3b2c9a1f6e20',
  title: ' Pro ',
  headline: '',
  logo_url: '',
  terms_url: '',
  cta_text: 'Pay with USDC',
  accent_color: '#111827',
  redirect_url: '',
  collect_email: false,
  collect_discord: false,
};

describe('payment links', () => {
  it('sends only what differs from the defaults', () => {
    expect(validatePaymentLink(draft)).toEqual({});
    expect(paymentLinkBody(draft)).toEqual({ plan_id: draft.plan_id, title: 'Pro' });
    expect(
      paymentLinkBody({ ...draft, cta_text: 'Join', accent_color: '#0F766E', terms_url: 'https://a.co/t', collect_email: true, collect_discord: true }),
    ).toMatchObject({ cta_text: 'Join', accent_color: '#0F766E', terms_url: 'https://a.co/t', collect_email: true, collect_discord: true });
  });

  it('reports the same problems the API rejects', () => {
    const errors = validatePaymentLink({
      ...draft,
      plan_id: 'x',
      title: ' ',
      headline: 'x'.repeat(161),
      cta_text: 'x'.repeat(81),
      accent_color: 'red',
      redirect_url: 'http://a.co',
      logo_url: `https://a.co/${'x'.repeat(2048)}`,
      terms_url: 'https://',
    });
    expect(Object.keys(errors).sort()).toEqual(
      ['accent_color', 'cta_text', 'headline', 'logo_url', 'plan_id', 'redirect_url', 'terms_url', 'title'].sort(),
    );
  });

  it('picks a readable button text colour', () => {
    expect(readableTextColor('#111827')).toBe('#ffffff');
    expect(readableTextColor('#fde047')).toBe('#000000');
  });
});
