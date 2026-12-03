import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Heart, ShoppingBag, User as UserIcon } from 'lucide-react';
import { useCartStore } from '../../store/cartStore';
import { useAuthStore } from '../../store/authStore';
import { ShagunGullakLogoIcon } from '../gullak/GullakIcons';

export const MobileBottomNav = () => {
  const location = useLocation();
  const { openDrawer, getItemCount } = useCartStore();
  const { user, isAuthenticated, wishlist } = useAuthStore();

  const cartCount = getItemCount();
  const wishlistCount = isAuthenticated ? wishlist?.length || 0 : 0;

  const isHome = location.pathname === '/';
  const isGullak = location.pathname.startsWith('/shagun-gullak');
  const isWishlist =
    location.pathname === '/wishlist' ||
    (location.pathname.startsWith('/account') && location.search.includes('tab=wishlist'));
  const isAccount =
    (location.pathname.startsWith('/account') && !location.search.includes('tab=wishlist')) ||
    location.pathname.startsWith('/auth');

  const navLinkClass = (active) =>
    `flex flex-col items-center justify-center gap-0.5 py-1.5 relative transition-colors ${
      active ? 'text-[#930303] font-semibold' : 'text-stone-600 hover:text-[#930303]'
    }`;

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200/90 shadow-[0_-6px_22px_rgba(28,20,16,0.08)] print:hidden pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-[68px] max-w-md mx-auto px-1">
        <Link to="/" className={navLinkClass(isHome)}>
          {isHome && <span className="absolute top-0 w-8 h-0.5 rounded-full bg-[#930303]" />}
          <Home className="w-6 h-6 stroke-[1.85]" />
          <span className="text-[11px] leading-none mt-0.5 tracking-tight">Home</span>
        </Link>

        <Link to="/shagun-gullak" className={navLinkClass(isGullak)}>
          {isGullak && <span className="absolute top-0 w-8 h-0.5 rounded-full bg-[#930303]" />}
          <span className="h-6 flex items-center justify-center">
            <ShagunGullakLogoIcon size={26} className="animate-gullak-shake-3s" />
          </span>
          <span className="text-[11px] leading-none mt-0.5 tracking-tight">Gullak</span>
        </Link>

        <Link
          to={isAuthenticated ? '/account?tab=wishlist' : '/wishlist'}
          className={navLinkClass(isWishlist)}
        >
          {isWishlist && <span className="absolute top-0 w-8 h-0.5 rounded-full bg-[#930303]" />}
          <span className="relative flex items-center justify-center">
            <Heart className={`w-6 h-6 stroke-[1.85] ${isWishlist ? 'fill-[#930303]/15' : ''}`} />
            {wishlistCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[17px] h-[17px] px-1 rounded-full bg-[#930303] text-white text-[9px] font-bold flex items-center justify-center shadow-2xs">
                {wishlistCount > 99 ? '99+' : wishlistCount}
              </span>
            )}
          </span>
          <span className="text-[11px] leading-none mt-0.5 tracking-tight">Wishlist</span>
        </Link>

        <button
          type="button"
          onClick={openDrawer}
          className={`${navLinkClass(false)} cursor-pointer`}
          aria-label="Open Shopping Bag"
        >
          <span className="relative flex items-center justify-center">
            <ShoppingBag className="w-6 h-6 stroke-[1.85]" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[17px] h-[17px] px-1 rounded-full bg-[#930303] text-white text-[9px] font-bold flex items-center justify-center shadow-2xs">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </span>
          <span className="text-[11px] leading-none mt-0.5 tracking-tight">Bag</span>
        </button>

        <Link
          to={isAuthenticated ? '/account' : '/auth'}
          className={navLinkClass(isAccount)}
        >
          {isAccount && <span className="absolute top-0 w-8 h-0.5 rounded-full bg-[#930303]" />}
          {isAuthenticated && user?.avatar ? (
            <span className="h-6 flex items-center justify-center">
              <img
                src={user.avatar}
                alt={user?.name || 'Account'}
                className={`w-8 h-8 rounded-full object-cover border-2 transition-transform ${
                  isAccount ? 'border-[#930303] scale-105' : 'border-stone-300'
                }`}
              />
            </span>
          ) : (
            <UserIcon className="w-7 h-7 stroke-[1.85]" />
          )}
          <span className="text-[11px] leading-none mt-0.5 tracking-tight">
            {isAuthenticated ? 'Account' : 'Sign In'}
          </span>
        </Link>
      </div>
    </nav>
  );
};

export default MobileBottomNav;
