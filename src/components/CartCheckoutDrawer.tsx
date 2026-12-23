import React, { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Minus, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Order, PaymentMethod } from '../types';
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS } from '../types';
import { SafeImage } from './SafeImage';

const FREE_SHIPPING_THRESHOLD = 400;
const SHIPPING_FEE = 19;

export const CartCheckoutDrawer: React.FC = () => {
  const {
    cart,
    cartOpen,
    setCartOpen,
    cartSubtotal,
    cartPatronagePln,
    updateCartQty,
    removeFromCart,
    user,
    profile,
    signInWithGoogle,
    placeOrder,
    setView,
    pushToast,
  } = useApp();

  const [step, setStep] = useState<'cart' | 'checkout' | 'done'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('blik');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (profile || user) {
      setCustomerName((prev) => prev || profile?.displayName || user?.displayName || '');
      setCustomerEmail((prev) => prev || profile?.email || user?.email || '');
      setCustomerPhone((prev) => prev || profile?.phone || '');
      setShippingAddress((prev) => prev || profile?.shippingAddress || '');
    }
  }, [profile, user]);

  useEffect(() => {
    if (!cartOpen) {
      setErrorMsg('');
      if (step === 'done') setStep('cart');
    }
  }, [cartOpen, step]);

  if (!cartOpen) return null;

  const shippingCost = cart.length === 0 ? 0 : cartSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const totalPln = cartSubtotal + shippingCost;
  const missingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - cartSubtotal);

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!user) {
      setErrorMsg('Zaloguj się przez Google, aby sfinalizować zamówienie.');
      return;
    }
    if (customerName.trim().length < 2 || customerPhone.trim().length < 5 || shippingAddress.trim().length < 5) {
      setErrorMsg('Uzupełnij poprawnie imię i nazwisko, numer telefonu oraz adres dostawy.');
      return;
    }

    setSubmitting(true);
    try {
      const order = await placeOrder({
        customerName,
        customerEmail: customerEmail || user.email || '',
        customerPhone,
        shippingAddress,
        paymentMethod,
      });
      setCompletedOrder(order);
      setStep('done');
      pushToast('Zamówienie potwierdzone', `Numer ${order.orderNumber} (${order.totalPln} PLN)`, 'success');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Nie udało się złożyć zamówienia.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Koszyk i płatność"
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs no-print"
      onClick={() => setCartOpen(false)}
    >
      <div
        className="w-full max-w-md bg-[#10130F] border-l border-[#332C1D] h-full flex flex-col justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-[#332C1D] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#F5EFE0]">
              {step === 'cart'
                ? 'Koszyk'
                : step === 'checkout'
                ? 'Dane dostawy i płatność'
                : 'Zamówienie złożone'}
            </h2>
            <p className="text-xs text-[#9A8F73]">DilloCrocodillo Marketplace · MTC Grupa</p>
          </div>
          <button
            type="button"
            aria-label="Zamknij koszyk"
            onClick={() => setCartOpen(false)}
            className="p-2 rounded-lg text-[#B4AA8C] hover:text-[#F5EFE0] hover:bg-[#1E1A11] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'cart' && (
            <div className="space-y-5">
              {cart.length > 0 && (
                <div className="space-y-2 pb-4 border-b border-[#332C1D]">
                  <div className="flex items-center justify-between text-xs text-[#B4AA8C] tabular-nums">
                    <span>
                      {missingForFree === 0
                        ? 'Kwalifikujesz się do darmowej dostawy kurierem.'
                        : `Brakuje ${missingForFree} PLN do darmowej dostawy.`}
                    </span>
                    <span className="font-mono">{Math.min(100, Math.round((cartSubtotal / FREE_SHIPPING_THRESHOLD) * 100))}%</span>
                  </div>
                  <div className="h-1.5 bg-[#1E1A11] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#DFB85B] transition-all duration-300"
                      style={{ width: `${Math.min(100, (cartSubtotal / FREE_SHIPPING_THRESHOLD) * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {cart.length === 0 ? (
                <div className="py-16 text-center space-y-4">
                  <p className="text-sm text-[#D6CAA8]">Twój koszyk jest pusty.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      setView('marketplace');
                    }}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1E1A11] text-[#F5EFE0] hover:bg-[#332C1D] cursor-pointer"
                  >
                    Przejdź do sklepu
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[#332C1D]">
                  {cart.map((item) => (
                    <li key={`${item.productId}-${item.variant}`} className="py-4 flex gap-4">
                      <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#0B0A07] border border-[#332C1D] shrink-0">
                        <SafeImage
                          src={item.imageUrl}
                          alt={item.name}
                          cropQuadrant={item.imageCrop || 'none'}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-medium text-[#F5EFE0] truncate">{item.name}</h3>
                          <button
                            type="button"
                            aria-label="Usuń z koszyka"
                            onClick={() => removeFromCart(item.productId, item.variant)}
                            className="text-[#8C8266] hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-xs text-[#9A8F73]">
                          Wariant: {item.variant}
                          {item.includesPhygitalNfc ? ' · NFC/DPP' : ''}
                        </p>
                        <div className="flex items-center justify-between pt-1">
                          <div className="inline-flex items-center border border-[#332C1D] rounded-md bg-[#0F0D09]">
                            <button
                              type="button"
                              aria-label="Zmniejsz ilość"
                              onClick={() => updateCartQty(item.productId, item.variant, -1)}
                              className="p-1.5 text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2.5 text-xs font-mono tabular-nums text-[#F5EFE0]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Zwiększ ilość"
                              onClick={() => updateCartQty(item.productId, item.variant, 1)}
                              className="p-1.5 text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="font-mono text-sm font-semibold text-[#F5EFE0] tabular-nums">
                            {item.pricePln * item.quantity} PLN
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {step === 'checkout' && (
            <form id="dc-checkout-form" onSubmit={(e) => void handleCheckoutSubmit(e)} className="space-y-4">
              {!user && (
                <div className="p-4 rounded-xl bg-[#181C15] border border-[#4D422B] space-y-3 text-xs">
                  <p className="text-[#F5EFE0] font-medium">
                    Wymagane logowanie do zapisania zamówienia
                  </p>
                  <p className="text-[#B4AA8C] leading-relaxed">
                    Zaloguj się kontem Google, aby przypisać zamówienie, odbierać powiadomienia push
                    o statusie przesyłki i aktywować karty Phygital NFC.
                  </p>
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                  >
                    Zaloguj przez Google
                  </button>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs text-[#B4AA8C]">Imię i nazwisko</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Jan Kowalski"
                  className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-[#B4AA8C]">Adres e-mail</label>
                <input
                  type="email"
                  required
                  maxLength={160}
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="jan@domena.pl"
                  className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-[#B4AA8C]">Telefon dla kuriera</label>
                <input
                  type="tel"
                  required
                  maxLength={40}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+48 500 600 700"
                  className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-[#B4AA8C]">Adres dostawy (ulica, kod, miasto)</label>
                <textarea
                  required
                  rows={2}
                  maxLength={300}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="ul. Marszałkowska 10/4, 00-001 Warszawa"
                  className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0] resize-none"
                />
              </div>

              <div className="space-y-2 pt-2">
                <label className="text-xs text-[#B4AA8C] inline-flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5" />
                  Metoda płatności online
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['blik', 'card', 'p24', 'apple_pay'] as PaymentMethod[]).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`px-3 py-2.5 text-xs font-medium rounded-lg border text-left transition-colors cursor-pointer ${
                        paymentMethod === method
                          ? 'bg-[#1E1A11] border-[#DFB85B] text-[#F5EFE0]'
                          : 'bg-[#0F0D09] border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0]'
                      }`}
                    >
                      {PAYMENT_METHOD_LABELS[method]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#15120C] border border-[#332C1D] text-[11px] text-[#B4AA8C] flex items-start gap-2 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#DFB85B] shrink-0 mt-0.5" />
                <span>
                  Bramka płatności online integruje Stripe Checkout (gdy ustawiono <code className="font-mono">STRIPE_SECRET_KEY</code>)
                  lub działa w jawnym trybie testowym bez prawdziwego obciążenia karty.
                </span>
              </div>

              {errorMsg && (
                <p className="text-xs text-red-400 bg-red-950/30 border border-red-900/50 rounded-lg p-3">
                  {errorMsg}
                </p>
              )}
            </form>
          )}

          {step === 'done' && completedOrder && (
            <div className="py-6 space-y-6">
              <div className="space-y-2">
                <CheckCircle2 className="w-10 h-10 text-[#DFB85B]" />
                <h3 className="text-xl font-semibold text-[#F5EFE0]">
                  Dziękujemy za zamówienie
                </h3>
                <p className="text-xs text-[#B4AA8C]">
                  Zamówienie <span className="font-mono text-[#F5EFE0]">{completedOrder.orderNumber}</span> zostało zapisane w Twoim Panelu Klienta.
                </p>
              </div>

              <dl className="bg-[#15120C] border border-[#332C1D] rounded-xl p-4 space-y-2.5 text-xs tabular-nums">
                <div className="flex justify-between">
                  <dt className="text-[#9A8F73]">Status</dt>
                  <dd className="text-[#DFB85B] font-medium">
                    {ORDER_STATUS_LABELS[completedOrder.status]}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9A8F73]">Płatność</dt>
                  <dd className="text-[#F5EFE0] font-mono">
                    {PAYMENT_METHOD_LABELS[completedOrder.paymentMethod]} · {completedOrder.totalPln} PLN
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9A8F73]">Referencja</dt>
                  <dd className="text-[#D6CAA8] font-mono">{completedOrder.paymentRef}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9A8F73]">Tryb bramki</dt>
                  <dd className="text-[#B4AA8C]">
                    {completedOrder.paymentMode === 'stripe_checkout' ? 'Stripe Checkout' : 'Bramka testowa'}
                  </dd>
                </div>
                {typeof completedOrder.patronageAmountPln === 'number' && completedOrder.patronageAmountPln > 0 && (
                  <div className="flex justify-between pt-2 border-t border-[#332C1D]">
                    <dt className="text-[#10B981]">Wsparcie gadów Crocodilia</dt>
                    <dd className="font-mono font-semibold text-[#10B981]">
                      {completedOrder.patronageAmountPln} PLN
                    </dd>
                  </div>
                )}
              </dl>

              {completedOrder.issuedNfcCodes.length > 0 && (
                <div className="p-4 rounded-xl bg-[#191E16] border border-[#DFB85B]/40 space-y-2 text-xs">
                  <p className="font-semibold text-[#DFB85B]">
                    Przypisany kod NFC do aktywacji paszportu DPP:
                  </p>
                  <div className="font-mono text-sm text-[#F5EFE0]">
                    {completedOrder.issuedNfcCodes.join(', ')}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      setView('phygital');
                    }}
                    className="text-xs text-[#DFB85B] underline underline-offset-4 cursor-pointer"
                  >
                    Otwórz skaner NFC i aktywuj teraz
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  setView('client');
                }}
                className="w-full py-3 text-sm font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
              >
                Przejdź do moich zamówień
              </button>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        {step !== 'done' && cart.length > 0 && (
          <div className="px-6 py-5 border-t border-[#332C1D] bg-[#0F0D09] space-y-4">
            <div className="space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-[#B4AA8C]">
                <span>Produkty</span>
                <span className="font-mono">{cartSubtotal} PLN</span>
              </div>
              <div className="flex justify-between text-[#B4AA8C]">
                <span>Dostawa kurierska</span>
                <span className="font-mono">{shippingCost === 0 ? 'Gratis' : `${shippingCost} PLN`}</span>
              </div>
              {cartPatronagePln > 0 && (
                <div className="flex justify-between text-[#10B981]">
                  <span>Wsparcie ochrony gadów (wliczone w koszyk)</span>
                  <span className="font-mono">{cartPatronagePln} PLN</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-semibold text-[#F5EFE0] pt-2 border-t border-[#332C1D]">
                <span>Razem do zapłaty</span>
                <span className="font-mono">{totalPln} PLN</span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full py-3 text-sm font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] transition-colors cursor-pointer"
              >
                Przejdź do płatności
              </button>
            ) : (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="px-4 py-3 text-xs font-medium rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] cursor-pointer"
                >
                  Wstecz
                </button>
                <button
                  type="submit"
                  form="dc-checkout-form"
                  disabled={submitting || !user}
                  className="flex-1 py-3 text-sm font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  {submitting ? 'Autoryzacja płatności...' : `Zapłać ${totalPln} PLN`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
