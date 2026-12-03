import React, { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { AnnouncementBar } from '../components/layout/AnnouncementBar';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { CartDrawer } from '../components/layout/CartDrawer';
import { AISearchBar } from '../components/ai/AISearchBar';
import { QuickViewModal } from '../components/product/QuickViewModal';
import { LiveRateModal } from '../components/common/LiveRateModal';
import { AuthModal } from '../components/common/AuthModal';
import { GlobalSeoSync } from '../components/common/SeoHead';

export const CustomerLayout = () => {
  return (
    <div className="min-h-screen flex flex-col bg-white text-charcoal font-body antialiased pb-[72px] md:pb-0 print:pb-0 print:bg-white print:text-black">
      <div className="print:hidden">
        <GlobalSeoSync />
        {/* Top Announcement Ribbon */}
        <AnnouncementBar />

        {/* Header Navigation */}
        <Navbar />
      </div>

      {/* Main Page Content */}
      <main className="flex-1 print:m-0 print:p-0">
        <Suspense fallback={<div role="status" aria-label="Loading page" className="min-h-[70vh] bg-[#FAF7F4]/40" />}>
          <Outlet />
        </Suspense>
      </main>

      {/* Global Customer Overlays & Footer */}
      <div className="print:hidden">
        <CartDrawer />
        <AISearchBar />
        <QuickViewModal />
        <LiveRateModal />
        <AuthModal />
        <Footer />
        <MobileBottomNav />
      </div>
    </div>
  );
};
