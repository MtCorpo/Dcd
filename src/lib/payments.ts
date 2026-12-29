// Bramka płatnicza DCD — Stripe Checkout.
// Klucz publikowalny WYŁĄCZNIE z sekretu Actions VITE_STRIPE_PUBLISHABLE_KEY
// (Mikro dodaje go w GitHub Settings → Secrets, nigdy w repo ani w czacie).
// Tworzenie sesji Checkout wymaga backendu /api/* (Firebase Functions albo
// Cloudflare Workers) z sekretem STRIPE_SECRET_KEY tylko po stronie backendu.
// Jedno konto Stripe (to z DilloMem) — DCD dokładane do niego, bez nowych kont.
// BLIK zostaje (decyzja Mikro 2026-12-29) jako metoda wewnątrz Stripe Checkout.
import type { PaymentMethod } from '../types';

export const stripePublishableKey: string =
  (import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string | undefined)?.trim() || '';

export const isStripePublishableConfigured = stripePublishableKey.startsWith('pk_');

export interface CheckoutSessionResult {
  ok: boolean;
  mode: 'test_gateway' | 'stripe_checkout';
  paymentRef: string;
  checkoutUrl: string | null;
  message: string;
}

export interface CheckoutSessionInput {
  orderNumber: string;
  totalPln: number;
  paymentMethod: PaymentMethod;
  customerEmail: string;
  items: { name: string; quantity: number; pricePln: number }[];
}

// Na GitHub Pages nie ma backendu /api/* — wtedy jawny tryb demo
// (test_gateway), nigdy udawane obciążenie. Po podpięciu backendu
// z STRIPE_SECRET_KEY ta sama funkcja zwraca prawdziwy Stripe Checkout.
export async function createCheckoutSession(
  input: CheckoutSessionInput
): Promise<CheckoutSessionResult> {
  try {
    const res = await fetch('/api/payments/create-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = (await res.json()) as Partial<CheckoutSessionResult>;
    if (res.ok && data.ok && data.paymentRef) {
      return {
        ok: true,
        mode: data.mode === 'stripe_checkout' ? 'stripe_checkout' : 'test_gateway',
        paymentRef: data.paymentRef,
        checkoutUrl: data.checkoutUrl ?? null,
        message: data.message || '',
      };
    }
    throw new Error(data.message || 'Bramka płatności odrzuciła inicjalizację sesji.');
  } catch (err) {
    if (err instanceof Error && err.message && !/fetch|json|network/i.test(err.message)) {
      throw err;
    }
    const token = Math.random().toString(36).slice(2, 10).toUpperCase();
    return {
      ok: true,
      mode: 'test_gateway',
      paymentRef: `TEST-${input.paymentMethod.toUpperCase().replace('_', '')}-${token}`,
      checkoutUrl: null,
      message: isStripePublishableConfigured
        ? 'Stripe: klucz publikowalny skonfigurowany, backend /api/* jeszcze niepodpięty — zamówienie demo bez obciążenia.'
        : 'Tryb demo: brak backendu /api/* i sekretu VITE_STRIPE_PUBLISHABLE_KEY — zamówienie bez obciążenia.',
    };
  }
}
