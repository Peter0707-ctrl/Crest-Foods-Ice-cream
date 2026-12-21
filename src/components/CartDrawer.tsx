import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  Mail,
  MessageCircle,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useCart } from '../context/useCart';
import { BRAND_CONFIG } from '../data/catalog';
import {
  checkRateLimit,
  isBotHoneypotTriggered,
  isValidPhone,
  sanitizePhone,
  sanitizeText,
} from '../utils/security';

interface HumanChallenge {
  question: string;
  token: string;
  localAnswer?: number;
}

export const CartDrawer: React.FC = () => {
  const {
    items,
    isDrawerOpen,
    closeDrawer,
    updateQty,
    removeItem,
    clearCart,
    buildWhatsAppUrl,
  } = useCart();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [fulfillment, setFulfillment] = useState<'delivery' | 'pickup'>('delivery');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [challenge, setChallenge] = useState<HumanChallenge | null>(null);
  const [challengeAnswer, setChallengeAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifiedOrder, setVerifiedOrder] = useState<{
    orderRef: string;
    whatsappUrl: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const loadChallenge = useCallback(async () => {
    setChallengeAnswer('');
    try {
      const res = await fetch('/api/challenge', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (res.ok) {
        const data = (await res.json()) as { question: string; token: string };
        setChallenge({ question: data.question, token: data.token });
        return;
      }
    } catch {
      // Dev-mode fallback when Vite dev server runs without server.mjs
    }
    const a = Math.floor(Math.random() * 8) + 2;
    const b = Math.floor(Math.random() * 8) + 2;
    setChallenge({ question: `${a} + ${b}`, token: 'local-dev', localAnswer: a + b });
  }, []);

  useEffect(() => {
    if (isDrawerOpen && items.length > 0 && !challenge) {
      void loadChallenge();
    }
  }, [isDrawerOpen, items.length, challenge, loadChallenge]);

  const handleVerifiedOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setVerifiedOrder(null);

    if (isBotHoneypotTriggered(honeypot)) {
      return;
    }

    const cleanName = sanitizeText(name, 80);
    const cleanPhone = sanitizePhone(phone, 24);
    const cleanLocation = sanitizeText(location, 140);
    const cleanNotes = sanitizeText(notes, 220);

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!isValidPhone(cleanPhone)) {
      setErrorMsg('Please enter a valid phone / WhatsApp number.');
      return;
    }
    if (fulfillment === 'delivery' && cleanLocation.length < 3) {
      setErrorMsg('Please enter your delivery area or street landmark.');
      return;
    }
    if (!challengeAnswer.trim()) {
      setErrorMsg('Please complete the human verification check.');
      return;
    }

    const localRate = checkRateLimit('order-submit', 4, 60_000);
    if (!localRate.allowed) {
      setErrorMsg(`Too many attempts. Please wait ${localRate.retryAfterSeconds}s.`);
      return;
    }

    setSubmitting(true);
    try {
      if (challenge && challenge.token !== 'local-dev') {
        const res = await fetch('/api/order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            name: cleanName,
            phone: cleanPhone,
            fulfillment,
            location: cleanLocation,
            notes: cleanNotes,
            honeypot,
            challengeToken: challenge.token,
            challengeAnswer: challengeAnswer.trim(),
            items: items.map((i) => ({
              productId: i.product.id,
              productName: i.product.name,
              variantId: i.variant.id,
              variantLabel: i.variant.label,
              quantity: i.quantity,
            })),
          }),
        });

        const data = (await res.json()) as {
          ok?: boolean;
          orderRef?: string;
          whatsappUrl?: string;
          error?: string;
          refreshChallenge?: boolean;
        };

        if (!res.ok || !data.ok || !data.whatsappUrl || !data.orderRef) {
          setErrorMsg(data.error || 'Could not verify order. Please try again.');
          if (data.refreshChallenge) {
            void loadChallenge();
          }
          return;
        }

        setVerifiedOrder({ orderRef: data.orderRef, whatsappUrl: data.whatsappUrl });
        void loadChallenge();
        window.open(data.whatsappUrl, '_blank', 'noopener,noreferrer');
      } else {
        // Local Vite dev fallback verification
        const parsed = Number.parseInt(challengeAnswer.trim(), 10);
        if (!challenge || parsed !== challenge.localAnswer) {
          setErrorMsg('Incorrect verification answer. Please try again.');
          void loadChallenge();
          return;
        }
        const url = buildWhatsAppUrl({
          name: cleanName,
          phone: cleanPhone,
          fulfillment,
          location: cleanLocation,
          notes: cleanNotes,
        });
        setVerifiedOrder({ orderRef: 'LOCAL-PREVIEW', whatsappUrl: url });
        void loadChallenge();
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch {
      setErrorMsg('Network error verifying your order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopySummary = async () => {
    const summary = [
      `${BRAND_CONFIG.name} Order`,
      ...items.map((i) => `- ${i.product.name} (${i.variant.label}) x${i.quantity}`),
      `Mode: ${fulfillment === 'delivery' ? 'Chilled Delivery' : 'Parlour Pickup'}`,
      name ? `Name: ${sanitizeText(name, 80)}` : '',
      phone ? `Phone: ${sanitizePhone(phone, 24)}` : '',
      location ? `Location: ${sanitizeText(location, 140)}` : '',
      notes ? `Notes: ${sanitizeText(notes, 220)}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  };

  return (
    <AnimatePresence>
      {isDrawerOpen && (
        <div className="fixed inset-0 z-[75] flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeDrawer}
            className="absolute inset-0 bg-[#03112E]/65 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-md bg-[#FAF7F2] h-full shadow-2xl flex flex-col border-l border-[#E6DDD0]"
          >
            {/* Header */}
            <div className="px-6 py-5 bg-[#051B47] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <ShoppingBag className="w-5 h-5 text-[#F6B254]" />
                <div>
                  <h2 className="font-serif text-2xl leading-none">Your Crest Basket</h2>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-white/65 mt-1">
                    Anti-Bot Verified Order
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="p-2 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Close basket"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <form
              onSubmit={handleVerifiedOrder}
              noValidate
              className="flex-1 flex flex-col min-h-0"
            >
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                {items.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-16">
                    <div className="w-16 h-16 rounded-full bg-[#F2EBE0] flex items-center justify-center text-[#072B75] mb-4">
                      <ShoppingBag className="w-7 h-7" />
                    </div>
                    <h3 className="font-serif text-2xl text-[#051B47]">Your basket is empty</h3>
                    <p className="text-sm text-[#5A657A] font-light mt-2 max-w-xs">
                      Explore our Artisan Ice Cream swirls and Gourmet Kettle Popcorn to compose
                      your order.
                    </p>
                    <button
                      type="button"
                      onClick={closeDrawer}
                      className="mt-6 px-6 py-2.5 rounded-full bg-[#072B75] text-white text-xs font-semibold uppercase tracking-[0.2em] hover:bg-[#D41414] transition-colors cursor-pointer"
                    >
                      Browse Menu
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Hidden Anti-Bot Honeypot */}
                    <div className="hidden" aria-hidden="true">
                      <label htmlFor="basket-company-url">Company Website</label>
                      <input
                        id="basket-company-url"
                        type="text"
                        name="company_url"
                        tabIndex={-1}
                        autoComplete="off"
                        value={honeypot}
                        onChange={(e) => setHoneypot(e.target.value)}
                      />
                    </div>

                    {/* Items list */}
                    <div className="space-y-3.5">
                      {items.map((item) => (
                        <div
                          key={item.key}
                          className="flex gap-3.5 bg-white p-3.5 rounded-2xl border border-[#E8DFD1]"
                        >
                          <img
                            src={item.product.image}
                            alt={item.product.name}
                            className="w-18 h-18 rounded-xl object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="font-serif text-lg text-[#051B47] leading-tight">
                                  {item.product.name}
                                </h4>
                                <p className="text-xs text-[#C86E12] font-medium mt-0.5">
                                  {item.variant.label}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeItem(item.key)}
                                className="text-[#9AA4B4] hover:text-[#D41414] transition-colors cursor-pointer"
                                aria-label="Remove item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="mt-3 flex items-center justify-between">
                              <div className="inline-flex items-center rounded-full border border-[#E2D8C8] bg-[#FAF7F2]">
                                <button
                                  type="button"
                                  onClick={() => updateQty(item.key, -1)}
                                  className="w-7 h-7 flex items-center justify-center text-[#051B47] hover:text-[#D41414] cursor-pointer"
                                  aria-label="Decrease"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-7 text-center text-xs font-semibold">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateQty(item.key, 1)}
                                  className="w-7 h-7 flex items-center justify-center text-[#051B47] hover:text-[#D41414] cursor-pointer"
                                  aria-label="Increase"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Quick Fulfillment & Customer Details */}
                    <div className="bg-white rounded-2xl p-4 border border-[#E8DFD1] space-y-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#051B47]">
                          Fulfillment Details
                        </span>
                        <button
                          type="button"
                          onClick={clearCart}
                          className="text-[11px] text-[#8B95A6] hover:text-[#D41414] underline cursor-pointer"
                        >
                          Clear basket
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F6DEEB]/65">
                        {(['delivery', 'pickup'] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setFulfillment(mode)}
                            className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                              fulfillment === mode
                                ? 'bg-[#EA337A] text-white shadow-xs'
                                : 'text-[#5A444D] hover:text-[#2A130E]'
                            }`}
                          >
                            {mode === 'delivery' ? 'Chilled Delivery' : 'Parlour Pickup'}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          required
                          type="text"
                          maxLength={80}
                          autoComplete="name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Your full name *"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E4DACB] text-xs text-[#051B47] focus:outline-none focus:border-[#072B75]"
                        />
                        <input
                          required
                          type="tel"
                          maxLength={24}
                          autoComplete="tel"
                          value={phone}
                          onChange={(e) => setPhone(sanitizePhone(e.target.value))}
                          placeholder="Phone / WhatsApp *"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E4DACB] text-xs text-[#051B47] focus:outline-none focus:border-[#072B75]"
                        />
                      </div>

                      {fulfillment === 'delivery' && (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-1.5">
                            {['Masaki', 'Oysterbay', 'Mikocheni', 'Msasani', 'Upanga', 'City Centre', 'Mbezi Beach'].map((zone) => (
                              <button
                                key={zone}
                                type="button"
                                onClick={() =>
                                  setLocation((prev) =>
                                    prev.toLowerCase().includes(zone.toLowerCase())
                                      ? prev
                                      : prev.trim()
                                      ? `${zone}, ${prev.trim()}`
                                      : zone
                                  )
                                }
                                className="px-2.5 py-1 rounded-full bg-[#FFF4F9] hover:bg-[#EA337A] text-[#3A1D16] hover:text-white border border-[#EBC6DA] text-[10px] font-semibold transition-colors cursor-pointer"
                              >
                                + {zone}
                              </button>
                            ))}
                          </div>
                          <input
                            required
                            type="text"
                            maxLength={140}
                            autoComplete="street-address"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            placeholder="Delivery area / street landmark (e.g. Masaki, Haile Selassie Rd) *"
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E4DACB] text-xs text-[#051B47] focus:outline-none focus:border-[#EA337A]"
                          />
                        </div>
                      )}

                      <textarea
                        rows={2}
                        maxLength={220}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Special notes (extra cones, gift ribbon, preferred time)..."
                        className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DACB] text-xs text-[#051B47] focus:outline-none focus:border-[#072B75] resize-none"
                      />

                      {/* Server-Signed Human Anti-Bot Verification */}
                      <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E4DACB] space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#051B47]">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                            Human Check *
                          </span>
                          <button
                            type="button"
                            onClick={() => void loadChallenge()}
                            className="inline-flex items-center gap-1 text-[10px] text-[#5A657A] hover:text-[#072B75] cursor-pointer"
                            aria-label="Refresh verification question"
                          >
                            <RefreshCw className="w-3 h-3" />
                            New
                          </button>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="px-3 py-2 rounded-lg bg-[#051B47] text-white text-xs font-bold tracking-wider select-none">
                            {challenge ? `${challenge.question} = ?` : '...'}
                          </span>
                          <input
                            required
                            type="text"
                            inputMode="numeric"
                            maxLength={4}
                            value={challengeAnswer}
                            onChange={(e) =>
                              setChallengeAnswer(e.target.value.replace(/[^\d]/g, ''))
                            }
                            placeholder="Answer"
                            className="flex-1 px-3 py-2 rounded-lg bg-white border border-[#D9CEBC] text-xs font-semibold text-[#051B47] focus:outline-none focus:border-[#072B75]"
                          />
                        </div>
                      </div>

                      {errorMsg && (
                        <div
                          role="alert"
                          className="flex items-center gap-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium"
                        >
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{errorMsg}</span>
                        </div>
                      )}

                      {verifiedOrder && (
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 space-y-2">
                          <p className="font-semibold">
                            Order #{verifiedOrder.orderRef} verified!
                          </p>
                          <a
                            href={verifiedOrder.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 underline font-semibold text-emerald-900"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Open WhatsApp if it didn&apos;t launch automatically
                          </a>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Footer Checkout Actions */}
              {items.length > 0 && (
                <div className="p-6 bg-white border-t border-[#E6DDD0] space-y-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#EA337A] hover:bg-[#072B75] disabled:opacity-60 text-white text-xs font-semibold uppercase tracking-[0.2em] transition-colors shadow-lg cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Verifying Order...
                      </>
                    ) : (
                      <>
                        <MessageCircle className="w-4 h-4" />
                        Verify &amp; Order via WhatsApp
                      </>
                    )}
                  </button>

                  <a
                    href={`mailto:${BRAND_CONFIG.email}?subject=${encodeURIComponent(
                      'New Crest Foods & Ice Cream Order'
                    )}&body=${encodeURIComponent(
                      [
                        'Hello Crest Foods & Ice Cream,',
                        '',
                        ...items.map(
                          (item, i) =>
                            `${i + 1}. ${item.product.name} — ${item.variant.label} × ${item.quantity}`
                        ),
                        '',
                        `Mode: ${fulfillment === 'delivery' ? 'Chilled Delivery' : 'Parlour Pickup'}`,
                        name ? `Name: ${name}` : '',
                        phone ? `Phone: ${phone}` : '',
                        location ? `Location: ${location}` : '',
                        notes ? `Notes: ${notes}` : '',
                      ]
                        .filter(Boolean)
                        .join('\n')
                    )}`}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-full bg-[#3A1D16] hover:bg-[#EA337A] text-white text-xs font-semibold uppercase tracking-[0.18em] transition-colors shadow-sm cursor-pointer"
                  >
                    <Mail className="w-4 h-4" />
                    Send Order via Email ({BRAND_CONFIG.email})
                  </a>

                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full border border-[#DDD2C0] text-[#051B47] hover:bg-[#FAF7F2] text-xs font-medium transition-colors cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Order summary copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy order summary
                      </>
                    )}
                  </button>
                </div>
              )}
            </form>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
