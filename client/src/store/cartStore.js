import { create } from 'zustand';
import { settingService } from '../services/api';

const loadCartFromStorage = () => {
  try {
    const saved = localStorage.getItem('bl_cart');
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
};

const loadCouponFromStorage = () => {
  try {
    const saved = localStorage.getItem('bl_coupon');
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
};

const calculateDiscount = (items, coupon) => {
  if (!coupon) return 0;
  const subtotal = items.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  if (subtotal < (coupon.minOrderValue || 0)) return 0;
  if (coupon.discountType === 'percentage') {
    const raw = (subtotal * coupon.value) / 100;
    const capped = (coupon.maxDiscount && Number(coupon.maxDiscount) > 0)
      ? Math.min(raw, Number(coupon.maxDiscount))
      : raw;
    return Math.round(capped);
  }
  return Math.round(Math.min(coupon.value, subtotal));
};

const initialItems = loadCartFromStorage();
const initialCoupon = loadCouponFromStorage();
const initialDiscount = calculateDiscount(initialItems, initialCoupon);

const loadShippingFromStorage = () => {
  try {
    const saved = localStorage.getItem('bl_shipping_settings');
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
};

export const useCartStore = create((set, get) => ({
  items: initialItems,
  isDrawerOpen: false,
  coupon: initialCoupon,
  discount: initialDiscount,
  shippingSettings: loadShippingFromStorage() || {
    shippingCharge: 500,
    freeShippingThreshold: 5000,
  },

  setShippingSettings: (settings) => {
    try {
      localStorage.setItem('bl_shipping_settings', JSON.stringify(settings));
    } catch {}
    set({ shippingSettings: settings });
  },

  fetchShippingSettings: async () => {
    try {
      const res = await settingService.getSettings();
      if (res?.settings?.shippingSettings) {
        get().setShippingSettings(res.settings.shippingSettings);
      }
    } catch {
      // ignore
    }
  },

  openDrawer: () => set({ isDrawerOpen: true }),
  closeDrawer: () => set({ isDrawerOpen: false }),
  toggleDrawer: () => set((state) => ({ isDrawerOpen: !state.isDrawerOpen })),

  addToCart: (product, variant, quantity = 1) => {
    const available = variant || product.variants?.[0];
    if (!available || (available.stock !== undefined && Number(available.stock) <= 0)) return;
    set((state) => {
      const selectedVariant = variant || product.variants?.[0] || {};
      const maxStock = selectedVariant.stock !== undefined && selectedVariant.stock !== null ? Number(selectedVariant.stock) : Infinity;
      const itemIndex = state.items.findIndex(
        (i) => i.product._id === product._id && (selectedVariant.sku ? i.variant?.sku === selectedVariant.sku : i.variant?.label === selectedVariant.label)
      );

      let newItems;
      if (itemIndex > -1) {
        newItems = [...state.items];
        newItems[itemIndex] = {
          ...newItems[itemIndex],
          variant: selectedVariant,
          price: selectedVariant.discountPrice ?? selectedVariant.price ?? 0,
          quantity: Math.min(maxStock, newItems[itemIndex].quantity + quantity),
        };
      } else {
        newItems = [
          ...state.items,
          {
            product,
            variant: selectedVariant,
            price: selectedVariant.discountPrice ?? selectedVariant.price ?? 0,
            quantity: Math.min(maxStock, quantity),
          },
        ];
      }

      localStorage.setItem('bl_cart', JSON.stringify(newItems));
      const newDiscount = calculateDiscount(newItems, state.coupon);
      return { items: newItems, discount: newDiscount, isDrawerOpen: true };
    });
  },

  removeFromCart: (productId, variantIdentifier) => {
    set((state) => {
      const newItems = state.items.filter(
        (i) => !(i.product._id === productId && (i.variant?.sku === variantIdentifier || i.variant?.label === variantIdentifier))
      );
      localStorage.setItem('bl_cart', JSON.stringify(newItems));
      const newDiscount = calculateDiscount(newItems, state.coupon);
      return { items: newItems, discount: newDiscount };
    });
  },

  updateQuantity: (productId, variantIdentifier, quantity) => {
    if (quantity <= 0) {
      get().removeFromCart(productId, variantIdentifier);
      return;
    }
    set((state) => {
      const newItems = state.items.map((i) => {
        if (i.product._id === productId && (i.variant?.sku === variantIdentifier || i.variant?.label === variantIdentifier)) {
          return { ...i, quantity: Math.min(i.variant?.stock ?? quantity, quantity) };
        }
        return i;
      });
      localStorage.setItem('bl_cart', JSON.stringify(newItems));
      const newDiscount = calculateDiscount(newItems, state.coupon);
      return { items: newItems, discount: newDiscount };
    });
  },

  clearCart: () => {
    localStorage.removeItem('bl_cart');
    localStorage.removeItem('bl_coupon');
    set({ items: [], coupon: null, discount: 0 });
  },

  applyCoupon: (coupon) => {
    const subtotal = get().getSubtotal();
    const qualifies = subtotal >= (coupon.minOrderValue || 0);
    const finalDiscount = qualifies ? calculateDiscount(get().items, coupon) : 0;
    localStorage.setItem('bl_coupon', JSON.stringify(coupon));
    set({
      coupon,
      discount: finalDiscount,
    });
  },

  removeCoupon: () => {
    localStorage.removeItem('bl_coupon');
    set({ coupon: null, discount: 0 });
  },

  getSubtotal: () => {
    const { items } = get();
    return items.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  },

  getShipping: () => {
    const subtotal = get().getSubtotal();
    if (subtotal === 0) return 0;
    const settings = get().shippingSettings;
    const rawCharge = settings?.shippingCharge;
    const charge = (rawCharge !== null && rawCharge !== undefined && rawCharge !== '' && !isNaN(Number(rawCharge)))
      ? Number(rawCharge)
      : 0;

    // If shipping charge is empty or 0, shipping is free!
    if (charge <= 0) return 0;

    const rawThreshold = settings?.freeShippingThreshold;
    const threshold = (rawThreshold !== null && rawThreshold !== undefined && rawThreshold !== '' && !isNaN(Number(rawThreshold)))
      ? Number(rawThreshold)
      : null;

    if (threshold !== null && threshold > 0 && subtotal >= threshold) {
      return 0;
    }

    return charge;
  },

  getTax: () => 0,

  getTotal: () => {
    const subtotal = get().getSubtotal();
    const discount = get().discount;
    const shipping = get().getShipping();
    return Math.max(0, subtotal - discount) + shipping;
  },

  getItemCount: () => {
    const { items } = get();
    return items.reduce((acc, item) => acc + item.quantity, 0);
  },
}));

// Silently preload live shipping settings
if (typeof window !== 'undefined') {
  setTimeout(() => {
    useCartStore.getState().fetchShippingSettings();
  }, 100);
}
