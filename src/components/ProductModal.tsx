import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { useCart } from '../context/useCart';
import {
  PRODUCTS,
  type ProductCategory,
  type ProductItem,
  type ProductVariant,
} from '../data/catalog';

interface FlavorOption {
  id: string;
  label: string;
  productId: string;
  swatch: string;
  coneImage: string;
  cupImage: string;
  tub500Image: string;
  tub1lImage: string;
}

const ICE_CREAM_FLAVORS: FlavorOption[] = [
  {
    id: 'vanilla',
    label: 'Vanilla',
    productId: 'ic-vanilla-bean',
    swatch: '#F3E5AB',
    coneImage: '/images/swirl-cone.jpg',
    cupImage: '/images/milky-cup-vanilla.png',
    tub500Image: '/images/milky-cup-vanilla.png',
    tub1lImage: '/images/ice-cream-collection.jpg',
  },
  {
    id: 'strawberry',
    label: 'Strawberry',
    productId: 'ic-berry-cream',
    swatch: '#EA337A',
    coneImage: '/images/milky-cup-strawberry.png',
    cupImage: '/images/milky-cup-strawberry.png',
    tub500Image: '/images/milky-cup-strawberry.png',
    tub1lImage: '/images/ice-cream-collection.jpg',
  },
  {
    id: 'chocolate',
    label: 'Chocolate',
    productId: 'ic-dark-cocoa',
    swatch: '#3A1D16',
    coneImage: '/images/milky-cup-chocolate.png',
    cupImage: '/images/milky-cup-chocolate.png',
    tub500Image: '/images/milky-cup-chocolate.png',
    tub1lImage: '/images/ice-cream-collection.jpg',
  },
  {
    id: 'mango',
    label: 'Mango',
    productId: 'ic-mango-passion',
    swatch: '#F59E0B',
    coneImage: '/images/swirl-cone.jpg',
    cupImage: '/images/milky-cup-mango.png',
    tub500Image: '/images/milky-cup-mango.png',
    tub1lImage: '/images/ice-cream-collection.jpg',
  },
  {
    id: 'mixed',
    label: 'Mixed Swirl',
    productId: 'ic-crest-swirl',
    swatch: 'linear-gradient(135deg, #EA337A 0%, #FFF3D6 50%, #3A1D16 100%)',
    coneImage: '/images/swirl-cone.jpg',
    cupImage: '/images/ice-cream-collection.jpg',
    tub500Image: '/images/ice-cream-collection.jpg',
    tub1lImage: '/images/ice-cream-collection.jpg',
  },
  {
    id: 'caramel',
    label: 'Salted Caramel',
    productId: 'ic-salted-caramel',
    swatch: '#C86E12',
    coneImage: '/images/swirl-cone.jpg',
    cupImage: '/images/milky-cup-vanilla.png',
    tub500Image: '/images/ice-cream-collection.jpg',
    tub1lImage: '/images/ice-cream-collection.jpg',
  },
];

const POPCORN_FLAVORS: FlavorOption[] = [
  {
    id: 'strawberry-shortcake',
    label: 'Strawberry Shortcake',
    productId: 'pc-strawberry-shortcake',
    swatch: '#EA337A',
    coneImage: '/images/popcorn-strawberry-shortcake.jpg',
    cupImage: '/images/popcorn-strawberry-shortcake.jpg',
    tub500Image: '/images/popcorn-canoes-hero.jpg',
    tub1lImage: '/images/events-catering.jpg',
  },
  {
    id: 'cookies-cream',
    label: 'Cookies & Cream',
    productId: 'pc-cookies-cream',
    swatch: '#3A1D16',
    coneImage: '/images/popcorn-cookies-cream.jpg',
    cupImage: '/images/popcorn-cookies-cream.jpg',
    tub500Image: '/images/popcorn-canoes-hero.jpg',
    tub1lImage: '/images/events-catering.jpg',
  },
  {
    id: 'birthday-cake',
    label: 'Birthday Cake',
    productId: 'pc-birthday-cake',
    swatch: '#F48C1C',
    coneImage: '/images/popcorn-birthday-cake.jpg',
    cupImage: '/images/popcorn-birthday-cake.jpg',
    tub500Image: '/images/popcorn-canoes-hero.jpg',
    tub1lImage: '/images/events-catering.jpg',
  },
  {
    id: 'salted-caramel',
    label: 'Salted Caramel',
    productId: 'pc-salted-caramel',
    swatch: '#C86E12',
    coneImage: '/images/popcorn-detail.jpg',
    cupImage: '/images/popcorn-detail.jpg',
    tub500Image: '/images/popcorn-canoes-hero.jpg',
    tub1lImage: '/images/events-catering.jpg',
  },
  {
    id: 'zebra-chocolate',
    label: 'Mixed Chocolate',
    productId: 'pc-zebra-chocolate',
    swatch: 'linear-gradient(135deg, #3A1D16 0%, #FFF7EC 100%)',
    coneImage: '/images/popcorn-collection.jpg',
    cupImage: '/images/popcorn-collection.jpg',
    tub500Image: '/images/popcorn-canoes-hero.jpg',
    tub1lImage: '/images/events-catering.jpg',
  },
  {
    id: 'savory-duo',
    label: 'Butter & Cheddar',
    productId: 'pc-savory-duo',
    swatch: '#EAB308',
    coneImage: '/images/popcorn-collection.jpg',
    cupImage: '/images/popcorn-collection.jpg',
    tub500Image: '/images/popcorn-canoes-hero.jpg',
    tub1lImage: '/images/events-catering.jpg',
  },
];

function getMatchedImage(
  category: ProductCategory,
  flavor: FlavorOption,
  variant: ProductVariant
): string {
  if (category === 'ice-cream') {
    switch (variant.id) {
      case 'cone':
        return flavor.coneImage;
      case 'cup':
        return flavor.cupImage;
      case 'tub-500':
        return flavor.tub500Image;
      case 'tub-1l':
        return flavor.tub1lImage;
      default:
        return flavor.cupImage;
    }
  }

  switch (variant.id) {
    case 'pouch':
      return flavor.coneImage;
    case 'box':
      return flavor.cupImage;
    case 'canoe':
      return flavor.tub500Image;
    case 'trio':
      return flavor.tub1lImage;
    default:
      return flavor.coneImage;
  }
}

const ProductModalContent: React.FC<{ product: ProductItem }> = ({ product }) => {
  const { closeProductModal, addToCart } = useCart();
  const [activeCategory, setActiveCategory] = useState<ProductCategory>(product.category);

  const flavorList = activeCategory === 'ice-cream' ? ICE_CREAM_FLAVORS : POPCORN_FLAVORS;
  const initialFlavorIdx = Math.max(
    0,
    flavorList.findIndex((f) => f.productId === product.id)
  );

  const [selectedFlavorIdx, setSelectedFlavorIdx] = useState(initialFlavorIdx);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeProductModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeProductModal]);

  const handleCategorySwitch = (nextCat: ProductCategory) => {
    if (nextCat === activeCategory) return;
    setActiveCategory(nextCat);
    setSelectedFlavorIdx(0);
    setSelectedVariantIdx(0);
  };

  const activeFlavor = flavorList[selectedFlavorIdx] ?? flavorList[0];
  const resolvedProduct =
    PRODUCTS.find((p) => p.id === activeFlavor.productId) ??
    PRODUCTS.find((p) => p.category === activeCategory) ??
    product;
  const variant = resolvedProduct.variants[selectedVariantIdx] ?? resolvedProduct.variants[0];
  const previewSrc = getMatchedImage(activeCategory, activeFlavor, variant);

  const handleAdd = () => {
    addToCart(resolvedProduct, variant, qty);
    closeProductModal();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6">
      {/* Crest Signature Tri-Flavor Backdrop: Strawberry Pink + Creamy Milk + Velvet Chocolate */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={closeProductModal}
        className="absolute inset-0 overflow-hidden backdrop-blur-md"
        style={{
          background:
            'radial-gradient(circle at 14% 18%, rgba(234, 51, 122, 0.72) 0%, rgba(246, 222, 235, 0.42) 34%, transparent 62%), radial-gradient(circle at 52% 48%, rgba(255, 248, 240, 0.48) 0%, transparent 56%), radial-gradient(circle at 88% 84%, rgba(58, 29, 22, 0.9) 0%, rgba(32, 14, 10, 0.94) 68%), linear-gradient(135deg, rgba(234, 51, 122, 0.65) 0%, rgba(255, 246, 238, 0.55) 48%, rgba(45, 21, 16, 0.92) 100%)',
        }}
      >
        <img
          src="/images/splash-strawberry.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute -top-10 -left-10 w-64 sm:w-80 md:w-96 opacity-45 mix-blend-screen -rotate-12 blur-[0.5px]"
        />
        <img
          src="/images/splash-milk.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[26rem] sm:w-[34rem] opacity-25 mix-blend-soft-light"
        />
        <img
          src="/images/splash-chocolate.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute -bottom-12 -right-10 w-64 sm:w-80 md:w-96 opacity-50 rotate-12 blur-[0.5px]"
        />
      </motion.div>

      {/* Main Polished Modal Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-4xl bg-gradient-to-br from-[#FFFBF8] via-[#FDF5F9] to-[#F9F1EB] rounded-[28px] overflow-hidden shadow-[0_30px_90px_rgba(36,15,24,0.45)] border border-[#F3CBE0]/80 flex flex-col md:flex-row max-h-[92vh] md:h-[660px]"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={closeProductModal}
          aria-label="Close product dialog"
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-white/95 text-[#3A1D16] hover:bg-[#EA337A] hover:text-white flex items-center justify-center shadow-md border border-[#F3D5E4] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left Dynamic Full-Bleed Photo Panel (100% Plain & Clean — Zero Overlays) */}
        <div className="md:w-[44%] relative h-52 sm:h-60 md:h-full shrink-0 overflow-hidden bg-[#F6DEEB]">
          <AnimatePresence mode="wait">
            <motion.img
              key={`${activeCategory}-${activeFlavor.id}-${variant.id}-${previewSrc}`}
              src={previewSrc}
              alt={`${resolvedProduct.name} — ${activeFlavor.label} — ${variant.label}`}
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="w-full h-full object-cover object-center"
            />
          </AnimatePresence>
        </div>

        {/* Right Configuration Column */}
        <div className="md:w-[56%] flex flex-col min-h-0 flex-1">
          <div className="flex-1 overflow-y-auto px-6 sm:px-8 pt-5 pb-4">
            {/* Two Services Toggle: Ice Cream (Main / First) & Popcorn (Second) */}
            <div className="pr-10 mb-4">
              <div className="inline-grid grid-cols-2 p-1 rounded-full bg-[#F6DEEB]/80 border border-[#EBC6DA]">
                <button
                  type="button"
                  onClick={() => handleCategorySwitch('ice-cream')}
                  className={`px-5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-[0.18em] transition-all cursor-pointer ${
                    activeCategory === 'ice-cream'
                      ? 'bg-[#EA337A] text-white shadow-xs'
                      : 'text-[#3A1D16] hover:text-[#EA337A]'
                  }`}
                >
                  Ice Cream
                </button>
                <button
                  type="button"
                  onClick={() => handleCategorySwitch('popcorn')}
                  className={`px-5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-[0.18em] transition-all cursor-pointer ${
                    activeCategory === 'popcorn'
                      ? 'bg-[#EA337A] text-white shadow-xs'
                      : 'text-[#3A1D16] hover:text-[#EA337A]'
                  }`}
                >
                  Popcorn
                </button>
              </div>
            </div>

            <h3 className="font-serif text-2xl sm:text-[30px] text-[#2A130E] leading-[1.12]">
              {resolvedProduct.name}
            </h3>

            <p className="text-[13px] text-[#5C443D] font-light mt-1.5 leading-relaxed">
              {resolvedProduct.description}
            </p>

            {/* Flavor Picker (Matches Photo Live) */}
            <div className="mt-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#3A1D16] mb-2">
                Select Flavour
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {flavorList.map((fl, idx) => {
                  const active = idx === selectedFlavorIdx;
                  return (
                    <button
                      key={fl.id}
                      type="button"
                      onClick={() => setSelectedFlavorIdx(idx)}
                      className={`px-3 py-2 rounded-xl border text-left transition-all flex items-center gap-2 cursor-pointer ${
                        active
                          ? 'border-[#EA337A] bg-white shadow-xs ring-2 ring-[#EA337A]/15'
                          : 'border-[#EEDCE5] bg-white/70 hover:bg-white hover:border-[#E5B8CE]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                        style={{ background: fl.swatch }}
                      />
                      <span className="text-xs font-semibold text-[#2A130E] truncate">
                        {fl.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Serving Format Picker */}
            <div className="mt-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#3A1D16] mb-2">
                Select Serving Format
              </p>
              <div className="space-y-2">
                {resolvedProduct.variants.map((v, idx) => {
                  const active = idx === selectedVariantIdx;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantIdx(idx)}
                      className={`w-full text-left px-4 py-2.5 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                        active
                          ? 'border-[#EA337A] bg-white shadow-sm ring-2 ring-[#EA337A]/15'
                          : 'border-[#EEDCE5] bg-white/70 hover:bg-white hover:border-[#E5B8CE]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center border transition-colors ${
                            active
                              ? 'bg-[#EA337A] border-[#EA337A] text-white'
                              : 'border-[#D5B5C5] bg-white'
                          }`}
                        >
                          {active && <Check className="w-3 h-3" />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#2A130E] truncate">{v.label}</p>
                          <p className="text-xs text-[#6E534B] truncate">{v.detail}</p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Pinned Bottom Quantity & Add to Order Bar */}
          <div className="shrink-0 px-6 sm:px-8 py-4 bg-white/90 backdrop-blur-sm border-t border-[#F1DAE5] flex items-center justify-between gap-4">
            <div className="inline-flex items-center rounded-full border border-[#EBCAD9] bg-[#FFF8FB] p-1">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#3A1D16] hover:bg-[#F6DEEB] cursor-pointer transition-colors"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-9 text-center text-sm font-bold text-[#2A130E]">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => q + 1)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#3A1D16] hover:bg-[#F6DEEB] cursor-pointer transition-colors"
                aria-label="Increase quantity"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAdd}
              className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#EA337A] hover:bg-[#3A1D16] text-white text-xs font-bold uppercase tracking-[0.2em] transition-colors shadow-md cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              Add to Order
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export const ProductModal: React.FC = () => {
  const { activeProduct } = useCart();

  return (
    <AnimatePresence>
      {activeProduct && <ProductModalContent key={activeProduct.id} product={activeProduct} />}
    </AnimatePresence>
  );
};
