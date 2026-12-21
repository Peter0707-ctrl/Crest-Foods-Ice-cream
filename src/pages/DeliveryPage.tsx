import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Snowflake,
  Truck,
} from 'lucide-react';
import { BRAND_CONFIG } from '../data/catalog';

const DELIVERY_ZONES = [
  'Masaki',
  'Oysterbay',
  'Msasani',
  'Mikocheni',
  'Upanga',
  'City Centre',
  'Kinondoni',
  'Mbezi Beach',
];

export const DeliveryPage: React.FC = () => {
  const orderMailto = `mailto:${BRAND_CONFIG.email}?subject=${encodeURIComponent(
    'Crest Foods & Ice Cream — Chilled Delivery Order'
  )}&body=${encodeURIComponent(
    'Hello Crest Foods & Ice Cream,\n\nI would like to place a chilled delivery order:\n- Flavour(s): \n- Serving Format (Cone / Cup / 500ml Tub / 1L Tub / Popcorn Canoe): \n- Delivery Area / Street Landmark: \n- Phone Number: \n- Preferred Time: \n'
  )}`;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#140D11] pt-28 pb-20">
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8 space-y-12">
        {/* Header Hero Card */}
        <section className="rounded-[28px] bg-[#F6DEEB] border border-[#EBC6DA] p-8 sm:p-14 text-center shadow-sm">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-[#EA337A] text-[11px] font-bold uppercase tracking-[0.22em]">
            <Truck className="w-3.5 h-3.5" />
            Chilled Delivery &amp; Parlour Pickup
          </div>
          <h1 className="font-rounded text-[2.2rem] sm:text-[3.1rem] font-bold text-[#140D11] leading-[1.12] mt-4 max-w-3xl mx-auto">
            Delivered cold to your door across Dar es Salaam.
          </h1>
          <p className="text-sm sm:text-base text-[#3B3036] mt-4 max-w-2xl mx-auto leading-relaxed">
            Every artisan ice cream tub, swirl, and freshly loaded gourmet popcorn canoe leaves our kitchen sealed in insulated thermal packs so it arrives velvety, frozen, and crisp.
          </p>

          {/* Primary Email-First Call to Action */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <a
              href={orderMailto}
              className="font-rounded inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-[#EA337A] hover:bg-[#3A1D16] text-white text-xs font-bold uppercase tracking-[0.18em] transition-colors shadow-md"
            >
              <Mail className="w-4 h-4" />
              <span>Order via Email ({BRAND_CONFIG.email})</span>
            </a>
            <Link
              to="/#order-menu"
              className="font-rounded inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-white hover:bg-[#FFF5FA] text-[#2A130E] border border-[#E2B4CC] text-xs font-bold uppercase tracking-[0.16em] transition-colors"
            >
              <span>Browse Flavours</span>
              <ArrowRight className="w-4 h-4 text-[#EA337A]" />
            </Link>
          </div>
        </section>

        {/* 3 Core Delivery Pillars */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-3xl p-7 border border-[#EEDCE5] space-y-3 shadow-2xs">
            <div className="w-11 h-11 rounded-2xl bg-[#FCE7F1] text-[#EA337A] flex items-center justify-center">
              <Snowflake className="w-5 h-5" />
            </div>
            <h2 className="font-rounded text-xl font-bold text-[#140D11]">
              45-Min Insulated Dispatch
            </h2>
            <p className="text-sm text-[#4C3F46] leading-relaxed">
              Thermal cold-pack packaging keeps 500ml &amp; 1L ice cream tubs perfectly frozen and gourmet popcorn canoes crisp all the way to your doorstep.
            </p>
          </div>

          <div className="bg-white rounded-3xl p-7 border border-[#EEDCE5] space-y-3 shadow-2xs">
            <div className="w-11 h-11 rounded-2xl bg-[#FCE7F1] text-[#EA337A] flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <h2 className="font-rounded text-xl font-bold text-[#140D11]">
              Dar es Salaam Coverage
            </h2>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {DELIVERY_ZONES.map((zone) => (
                <span
                  key={zone}
                  className="px-3 py-1 rounded-full bg-[#FAF2F6] border border-[#EED2E1] text-xs font-medium text-[#3A1D16]"
                >
                  {zone}
                </span>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl p-7 border border-[#EEDCE5] space-y-3 shadow-2xs">
            <div className="w-11 h-11 rounded-2xl bg-[#FCE7F1] text-[#EA337A] flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <h2 className="font-rounded text-xl font-bold text-[#140D11]">
              Daily Hours &amp; Pickup
            </h2>
            <p className="text-sm text-[#4C3F46] leading-relaxed">
              Monday–Thursday: 10 AM – 9 PM<br />
              Friday–Saturday: 10 AM – 11 PM<br />
              Sunday: 11 AM – 10 PM
            </p>
          </div>
        </section>

        {/* Official Email Desk Highlight */}
        <section className="bg-white rounded-3xl p-8 sm:p-10 border border-[#EEDCE5] flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-2xs">
          <div className="space-y-2 max-w-xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#EA337A]">
              Preferred Contact Channel
            </p>
            <h2 className="font-rounded text-2xl sm:text-3xl font-bold text-[#140D11]">
              Email us directly for delivery, custom tubs &amp; events
            </h2>
            <p className="text-sm text-[#4C3F46] leading-relaxed">
              For fast order confirmation, corporate deliveries, and scheduled event drop-offs, email{' '}
              <a
                href={`mailto:${BRAND_CONFIG.email}`}
                className="font-semibold text-[#EA337A] hover:underline"
              >
                {BRAND_CONFIG.email}
              </a>{' '}
              or{' '}
              <a
                href="mailto:info@cresticecream.com"
                className="font-semibold text-[#EA337A] hover:underline"
              >
                info@cresticecream.com
              </a>
              .
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <a
              href={orderMailto}
              className="font-rounded inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#EA337A] hover:bg-[#3A1D16] text-white text-xs font-bold uppercase tracking-[0.18em] transition-colors shadow-sm"
            >
              <Mail className="w-4 h-4" />
              <span>Email {BRAND_CONFIG.email}</span>
            </a>
            <a
              href={`https://wa.me/${BRAND_CONFIG.whatsappNumber}?text=${encodeURIComponent(
                'Hello Crest Foods & Ice Cream! I would like to arrange a chilled delivery.'
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-rounded inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#FAF2F6] hover:bg-[#F6DEEB] text-[#2A130E] border border-[#E2B4CC] text-xs font-bold uppercase tracking-[0.16em] transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#EA337A]" />
              <span>WhatsApp</span>
            </a>
          </div>
        </section>
      </div>
    </div>
  );
};
