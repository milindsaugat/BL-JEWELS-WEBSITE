import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ChevronDown,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
  ArrowRight,
  Lock,
} from 'lucide-react';
import { gullakService } from '../services/api';
import {
  ShagunGullakLogoIcon,
  MonthlyCalendarIcon,
  BonusVaultIcon,
  NomineeShieldIcon,
} from '../components/gullak/GullakIcons';
import { GullakEnrollModal } from '../components/gullak/GullakEnrollModal';
import { GullakQuickPayModal } from '../components/gullak/GullakQuickPayModal';
import { GullakHowItWorks } from '../components/gullak/GullakHowItWorks';

const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

export const ShagunGullakPage = () => {
  const [searchParams] = useSearchParams();
  const [config, setConfig] = useState(null);
  const [quickAmount, setQuickAmount] = useState(5000);
  const [quickPhone, setQuickPhone] = useState('');
  const [quickError, setQuickError] = useState('');

  // Calculator state
  const [calcAmount, setCalcAmount] = useState(5000);
  const [calcTier, setCalcTier] = useState('10'); // '10' (11th mo 100%) | '7' (8th mo 50%) | '5' (6th mo 25%)

  // Modals & Accordions
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [quickPayOpen, setQuickPayOpen] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [showTerms, setShowTerms] = useState(true);

  useEffect(() => {
    gullakService
      .getConfig()
      .then((res) => {
        if (res?.config) {
          setConfig(res.config);
          const defAmt = Number(res.config.defaultCalculatorAmount || 5000);
          setQuickAmount(defAmt);
          setCalcAmount(defAmt);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const payId = searchParams.get('pay');
    if (payId) {
      setQuickPayOpen(true);
    }
  }, [searchParams]);

  const minAmt = Number(config?.minInstallmentAmount || 1000);
  const stepAmt = Number(config?.installmentStep || 100);
  const maxAmt = Number(config?.maxInstallmentAmount || 100000);
  const sliderMax = Math.min(maxAmt, 100000);
  const firstInstBonusPct = Number(config?.firstInstallmentDiscountPercent || 0);

  const calcStats = useMemo(() => {
    const amt = Math.max(minAmt, Number(calcAmount) || minAmt);
    const months = Number(calcTier);
    const paid = amt * months;
    const bonusPct = months === 10 ? 100 : months === 7 ? 50 : 25;
    const bonus = Math.round((amt * bonusPct) / 100);
    const firstBonus = firstInstBonusPct > 0 ? Math.round((amt * firstInstBonusPct) / 100) : 0;
    const totalWorth = paid + bonus + firstBonus;
    const effectiveDiscountPct = ((bonus + firstBonus) / totalWorth) * 100;

    return {
      amt,
      months,
      paid,
      bonusPct,
      bonus: bonus + firstBonus,
      totalWorth,
      effectiveDiscountPct: effectiveDiscountPct.toFixed(1),
      redemptionMonthLabel: months === 10 ? '11th Month' : months === 7 ? '8th Month' : '6th Month',
    };
  }, [calcAmount, calcTier, minAmt, firstInstBonusPct]);

  // SVG Donut / Pie chart math
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const bonusFraction = calcStats.totalWorth > 0 ? calcStats.bonus / calcStats.totalWorth : 0.09;
  const bonusDash = circumference * bonusFraction;

  const handleStartNow = (e) => {
    e.preventDefault();
    const amt = Number(quickAmount);
    if (!Number.isFinite(amt) || amt < minAmt || amt % stepAmt !== 0) {
      setQuickError(`Enter an amount of at least ${formatINR(minAmt)} in multiples of ₹${stepAmt}.`);
      return;
    }
    setQuickError('');
    setEnrollOpen(true);
  };

  const hasBannerImage = Boolean(config?.heroBannerImage || config?.heroMobileBannerImage);
  const desktopBannerUrl = config?.heroBannerImage || config?.heroMobileBannerImage || '';
  const mobileBannerUrl = config?.heroMobileBannerImage || config?.heroBannerImage || '';
  const showImageOnlyHero = hasBannerImage && config?.heroBannerImageOnly !== false;

  return (
    <div className="bg-[#FAF7F2] text-stone-900">
      {/* 1. HERO SECTION */}
      {showImageOnlyHero ? (
        <section className="bg-gradient-to-b from-[#FAF7F2] to-[#F7ECE4] border-b border-stone-200">
          {/* Pure full-clarity Hero Banner Image (No opacity fade, No overlaid text) */}
          <div className="w-full overflow-hidden">
            {desktopBannerUrl && (
              <img
                src={desktopBannerUrl}
                alt="Shagun Gullak Banner"
                className="hidden md:block w-full h-auto max-h-[500px] object-cover opacity-100"
              />
            )}
            {mobileBannerUrl && (
              <img
                src={mobileBannerUrl}
                alt="Shagun Gullak Banner"
                className="md:hidden w-full h-auto max-h-[420px] object-cover opacity-100"
              />
            )}
          </div>

          {/* Quick Enrollment Bar neatly docked below banner image */}
          <div className="container-bl py-6 sm:py-8">
            <div className="max-w-3xl mx-auto">
              <form
                onSubmit={handleStartNow}
                className="bg-white p-3 sm:p-3.5 rounded-2xl shadow-lg border border-stone-200 grid sm:grid-cols-[1fr_1fr_auto] gap-2.5 items-center"
              >
                <input
                  type="number"
                  min={minAmt}
                  step={stepAmt}
                  value={quickAmount}
                  onChange={(e) => setQuickAmount(e.target.value)}
                  placeholder={`Monthly Amount (Min ₹${minAmt})`}
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm font-semibold text-stone-900 focus:outline-none focus:border-[#930303]"
                />
                <input
                  type="tel"
                  value={quickPhone}
                  onChange={(e) => setQuickPhone(e.target.value)}
                  placeholder="Mobile Number (10 digits)"
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-[#930303]"
                />
                <button
                  type="submit"
                  className="px-7 py-3.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl text-xs sm:text-sm font-bold tracking-wider uppercase cursor-pointer shadow-sm transition-colors"
                >
                  {config?.ctaText || 'START NOW'}
                </button>
              </form>
              {quickError && <p className="text-xs text-red-700 mt-1.5 text-center font-medium">{quickError}</p>}

              <div className="text-center sm:text-right mt-3 text-xs text-stone-700">
                Want to pay your Shagun Gullak Installment?{' '}
                <button
                  type="button"
                  onClick={() => setQuickPayOpen(true)}
                  className="font-bold text-[#930303] underline hover:text-[#7A0303] cursor-pointer"
                >
                  Click to Pay
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="relative overflow-hidden bg-gradient-to-br from-[#FBF4EE] via-[#F7E8E4] to-[#FAF3E6] border-b border-stone-200">
          {desktopBannerUrl && (
            <img
              src={desktopBannerUrl}
              alt="Shagun Gullak Hero"
              className="hidden md:block absolute inset-0 w-full h-full object-cover opacity-100 pointer-events-none"
            />
          )}
          {mobileBannerUrl && (
            <img
              src={mobileBannerUrl}
              alt="Shagun Gullak Mobile Hero"
              className="md:hidden absolute inset-0 w-full h-full object-cover opacity-100 pointer-events-none"
            />
          )}

          <div className="container-bl relative z-10 py-10 sm:py-14">
            <div className="max-w-4xl mx-auto text-center space-y-4">
              {config?.heroBadgeText && (
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-[#C9A44A]/40 text-[#930303] text-[11px] font-bold tracking-widest uppercase shadow-2xs">
                  <ShagunGullakLogoIcon size={18} />
                  <span>{config.heroBadgeText}</span>
                </div>
              )}

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-[#1C1410] tracking-tight">
                {config?.heroTitle || 'Shagun Gullak'}
                <span className="block text-xl sm:text-2xl font-normal text-[#930303] mt-2">
                  Pay 10 installments, get <strong className="font-bold">100% off</strong> on your 11th installment*
                </span>
              </h1>

              {config?.heroSubtitle && (
                <p className="text-xs sm:text-sm text-stone-700 max-w-2xl mx-auto leading-relaxed">
                  {config.heroSubtitle}
                </p>
              )}
              <p className="text-[11px] text-stone-600">*Redeemable from 6th month onwards</p>
            </div>

            {/* Quick Enrollment Bar */}
            <div className="max-w-3xl mx-auto mt-7">
              <form
                onSubmit={handleStartNow}
                className="bg-white p-3 sm:p-3.5 rounded-2xl shadow-lg border border-stone-200 grid sm:grid-cols-[1fr_1fr_auto] gap-2.5 items-center"
              >
                <input
                  type="number"
                  min={minAmt}
                  step={stepAmt}
                  value={quickAmount}
                  onChange={(e) => setQuickAmount(e.target.value)}
                  placeholder={`Monthly Amount (Min ₹${minAmt})`}
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm font-semibold text-stone-900 focus:outline-none focus:border-[#930303]"
                />
                <input
                  type="tel"
                  value={quickPhone}
                  onChange={(e) => setQuickPhone(e.target.value)}
                  placeholder="Mobile Number (10 digits)"
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-[#930303]"
                />
                <button
                  type="submit"
                  className="px-7 py-3.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl text-xs sm:text-sm font-bold tracking-wider uppercase cursor-pointer shadow-sm transition-colors"
                >
                  {config?.ctaText || 'START NOW'}
                </button>
              </form>
              {quickError && <p className="text-xs text-red-700 mt-1.5 text-center font-medium">{quickError}</p>}

              <div className="text-center sm:text-right mt-3 text-xs text-stone-700">
                Want to pay your Shagun Gullak Installment?{' '}
                <button
                  type="button"
                  onClick={() => setQuickPayOpen(true)}
                  className="font-bold text-[#930303] underline hover:text-[#7A0303] cursor-pointer"
                >
                  Click to Pay
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 2. WHY SHAGUN GULLAK? */}
      <section className="py-12 sm:py-16 bg-white border-b border-stone-200">
        <div className="container-bl max-w-5xl">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-center text-stone-900 mb-9">
            Why Shagun Gullak?
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-[#FAF7F2] border border-stone-200 text-center space-y-2.5">
              <div className="mx-auto text-[#930303] flex justify-center">
                <MonthlyCalendarIcon size={34} />
              </div>
              <h3 className="font-display text-lg font-bold text-stone-900">Plan Ahead</h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                Subscribe from just {formatINR(minAmt)}/month (multiples of ₹{stepAmt}) to effortlessly build towards high-value jewellery purchases.
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-[#FAF7F2] border border-stone-200 text-center space-y-2.5">
              <div className="mx-auto text-[#930303] flex justify-center">
                <NomineeShieldIcon size={34} />
              </div>
              <h3 className="font-display text-lg font-bold text-stone-900">For Special Moments</h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                Ideal for Bridal Trousseau, Anniversaries, Dhanteras &amp; Birthdays with full nominee protection for peace of mind.
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-[#FAF7F2] border border-stone-200 text-center space-y-2.5">
              <div className="mx-auto text-[#930303] flex justify-center">
                <BonusVaultIcon size={34} />
              </div>
              <h3 className="font-display text-lg font-bold text-stone-900">Special 10+1 Discount</h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                Pay 10 installments on time &amp; enjoy 100% special discount equal to one monthly installment in the 11th month.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. HOW DOES IT WORK? (3 EASY STEPS — L-BRANCH ANIMATED COMPONENT) */}
      <GullakHowItWorks />

      {/* 4. INTERACTIVE SHAGUN GULLAK CALCULATOR */}
      <section className="py-12 sm:py-16 bg-white border-b border-stone-200">
        <div className="container-bl max-w-5xl">
          <div className="text-center mb-8">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-stone-900">
              Shagun Gullak 10+1 Calculator
            </h2>
            <p className="text-xs text-stone-500 mt-1">Slide or enter your monthly installment to preview total jewellery value</p>
          </div>

          <div className="bg-[#FAF7F2] rounded-3xl border border-stone-200 p-6 sm:p-8 grid md:grid-cols-2 gap-8 items-center">
            {/* Left Controls & Donut Chart */}
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-stone-800 mb-2">
                  Choose Monthly Installment Amount
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={minAmt}
                    step={stepAmt}
                    max={maxAmt}
                    value={calcAmount}
                    onChange={(e) => setCalcAmount(Number(e.target.value))}
                    className="flex-1 px-4 py-2.5 bg-white border border-stone-200 rounded-xl text-base font-bold text-[#930303]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setQuickAmount(calcAmount);
                      setEnrollOpen(true);
                    }}
                    className="px-5 py-2.5 bg-[#930303] text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    START
                  </button>
                </div>
                <input
                  type="range"
                  min={minAmt}
                  max={sliderMax}
                  step={stepAmt}
                  value={Math.min(sliderMax, Math.max(minAmt, Number(calcAmount) || minAmt))}
                  onChange={(e) => setCalcAmount(Number(e.target.value))}
                  className="w-full mt-3 accent-[#930303] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-stone-500 mt-1">
                  <span>{formatINR(minAmt)}</span>
                  <span>{formatINR(sliderMax)}</span>
                </div>
              </div>

              {/* Pie / Donut Visual */}
              <div className="flex items-center justify-center gap-6 py-2">
                <div className="relative w-40 h-40">
                  <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
                    <circle cx="80" cy="80" r={radius} fill="none" stroke="#F1D5D5" strokeWidth="24" />
                    <circle
                      cx="80"
                      cy="80"
                      r={radius}
                      fill="none"
                      stroke="#16A34A"
                      strokeWidth="24"
                      strokeDasharray={`${bonusDash} ${circumference}`}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] text-stone-500 uppercase font-bold">Total Worth</span>
                    <span className="text-sm font-extrabold text-stone-900">{formatINR(calcStats.totalWorth)}</span>
                  </div>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-[#F1D5D5] border border-rose-300" />
                    <span>You Pay ({calcStats.months} mo): <strong>{formatINR(calcStats.paid)}</strong></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-emerald-600" />
                    <span>Special Bonus ({calcStats.bonusPct}%): <strong className="text-emerald-700">{formatINR(calcStats.bonus)}</strong></span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Summary & Early Redemption Switch */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-stone-100">
                  <span className="text-stone-600">Your Total Payment ({calcStats.months} months)</span>
                  <strong className="text-stone-900">{formatINR(calcStats.paid)}</strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-stone-100">
                  <span className="text-emerald-700 font-medium">
                    {calcStats.bonusPct}% Discount in {calcStats.redemptionMonthLabel}
                  </span>
                  <strong className="text-emerald-700">+{formatINR(calcStats.bonus)}</strong>
                </div>
                <div className="flex justify-between py-2 items-center">
                  <span className="font-bold text-stone-900">Buy Jewellery Worth</span>
                  <span className="text-xl font-extrabold text-[#930303]">{formatINR(calcStats.totalWorth)}</span>
                </div>
                <div className="flex justify-between items-center text-[11px] bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
                  <span className="text-emerald-900 font-medium">Effective Discount Advantage</span>
                  <strong className="text-emerald-700">{calcStats.effectiveDiscountPct}% Extra Benefit</strong>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold text-stone-700 mb-2">Preview Early Redemption Tiers:</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: '10', title: '11th Month', sub: '10 paid • 100%' },
                    { id: '7', title: '8th Month', sub: '7 paid • 50%' },
                    { id: '5', title: '6th Month', sub: '5 paid • 25%' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCalcTier(opt.id)}
                      className={`p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        calcTier === opt.id
                          ? 'bg-[#930303] text-white border-[#930303]'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-[#930303]'
                      }`}
                    >
                      <div className="text-[11px] font-bold">{opt.title}</div>
                      <div className={`text-[10px] ${calcTier === opt.id ? 'text-white/80' : 'text-stone-500'}`}>
                        {opt.sub}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. DISCOUNT TABLE & RESTRICTIONS */}
      <section className="py-12 bg-[#FAF7F2] border-b border-stone-200">
        <div className="container-bl max-w-5xl space-y-6">
          <h2 className="font-display text-2xl font-bold text-center text-stone-900">
            Discount Schedule &amp; Eligibility Rules
          </h2>
          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#930303] text-white uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-4">You Pay For</th>
                  <th className="py-3 px-4">Special Discount</th>
                  <th className="py-3 px-4">Redemption Month</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                <tr>
                  <td className="py-3 px-4 font-bold">10 months</td>
                  <td className="py-3 px-4 text-emerald-700 font-semibold">100% of one installment + 1st installment discount</td>
                  <td className="py-3 px-4">11th month</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-bold">7 months</td>
                  <td className="py-3 px-4 text-emerald-700 font-semibold">50% of one installment + 1st installment discount</td>
                  <td className="py-3 px-4">8th month</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-bold">5 months</td>
                  <td className="py-3 px-4 text-emerald-700 font-semibold">25% of one installment + 1st installment discount</td>
                  <td className="py-3 px-4">6th month</td>
                </tr>
              </tbody>
            </table>
            <div className="p-3.5 bg-amber-50/70 border-t border-amber-200 text-xs text-amber-950 font-medium">
              <strong>Important Note:</strong> You are not eligible for any discount (including 1st installment discount) if you pay less than 5 installments or make more than 2 late payments.
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 bg-white rounded-2xl border border-emerald-200 space-y-1.5">
              <p className="font-bold text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 size={15} /> Eligible Jewellery Categories
              </p>
              <p className="text-stone-600">
                Diamond studded jewellery, Gemstone studded jewellery, Plain Gold jewellery, and Preset Solitaire jewellery.
              </p>
            </div>
            <div className="p-4 bg-white rounded-2xl border border-rose-200 space-y-1.5">
              <p className="font-bold text-rose-800 flex items-center gap-1.5">
                <ShieldAlert size={15} /> Excluded Items (Not Redeemable)
              </p>
              <p className="text-stone-600">
                Silver Coins, Gold Coins, Silver Jewellery, and loose Solitaires cannot be purchased using Shagun Gullak vouchers.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FAQS & TERMS */}
      <section className="py-12 bg-white">
        <div className="container-bl max-w-4xl space-y-8">
          {/* FAQs */}
          <div className="space-y-3">
            <h2 className="font-display text-2xl font-bold text-center text-stone-900 mb-4">
              Frequently Asked Questions
            </h2>
            {(config?.faqs || []).map((faq, idx) => (
              <div key={idx} className="border border-stone-200 rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(openFaqIdx === idx ? -1 : idx)}
                  className="w-full px-5 py-3.5 text-left text-xs sm:text-sm font-bold text-stone-900 flex items-center justify-between bg-[#FAF7F2]/60 cursor-pointer"
                >
                  <span>{faq.question}</span>
                  <ChevronDown size={16} className={`transition-transform ${openFaqIdx === idx ? 'rotate-180' : ''}`} />
                </button>
                {openFaqIdx === idx && (
                  <div className="px-5 py-3.5 text-xs text-stone-600 leading-relaxed bg-white">
                    {faq.answer}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Terms & Conditions */}
          <div className="border border-stone-200 rounded-2xl p-5 sm:p-6 bg-[#FAF7F2] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-stone-900">
                BL Jewels Shagun Gullak — Terms &amp; Conditions
              </h3>
              <button
                type="button"
                onClick={() => setShowTerms((v) => !v)}
                className="text-xs font-bold text-[#930303] cursor-pointer"
              >
                {showTerms ? 'Hide T&C' : 'Show T&C'}
              </button>
            </div>
            {showTerms && (
              <div className="space-y-4 text-xs text-stone-700 leading-relaxed">
                {(config?.termsSections || []).map((sec, i) => (
                  <div key={i} className="space-y-1.5">
                    <h4 className="font-bold text-stone-900 uppercase tracking-wide text-[11px]">{sec.heading}</h4>
                    <ol className="list-decimal pl-5 space-y-1">
                      {(sec.points || []).map((pt, j) => (
                        <li key={j}>{pt}</li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Modals */}
      <GullakEnrollModal
        isOpen={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        config={config}
        initialAmount={Number(quickAmount) || minAmt}
        initialPhone={quickPhone}
      />
      <GullakQuickPayModal
        isOpen={quickPayOpen}
        onClose={() => setQuickPayOpen(false)}
        initialGullakId={searchParams.get('pay') || ''}
      />
    </div>
  );
};

export default ShagunGullakPage;
