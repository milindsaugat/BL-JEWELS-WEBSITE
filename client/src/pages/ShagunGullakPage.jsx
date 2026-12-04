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
                className="bg-white p-3 sm:p-3.5 rounded-2xl shadow-lg border border-[#E5D7C3] grid sm:grid-cols-[175px_1fr_auto] gap-2.5 items-center"
              >
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs sm:text-sm font-bold text-[#930303]">
                    ₹
                  </span>
                  <input
                    type="number"
                    min={minAmt}
                    step={stepAmt}
                    value={quickAmount}
                    onChange={(e) => setQuickAmount(e.target.value)}
                    placeholder={`Min ${minAmt}`}
                    className="w-full pl-7 pr-3 py-3 bg-[#FAF7F2] border border-[#E5D7C3] rounded-xl text-xs sm:text-sm font-bold text-[#930303] focus:outline-none focus:border-[#930303]"
                  />
                </div>
                <input
                  type="tel"
                  value={quickPhone}
                  onChange={(e) => setQuickPhone(e.target.value)}
                  placeholder="Mobile Number (10 digits)"
                  className="w-full px-4 py-3 bg-[#FAF7F2] border border-[#E5D7C3] rounded-xl text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-[#930303]"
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
                className="bg-white p-3 sm:p-3.5 rounded-2xl shadow-lg border border-[#E5D7C3] grid sm:grid-cols-[175px_1fr_auto] gap-2.5 items-center"
              >
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs sm:text-sm font-bold text-[#930303]">
                    ₹
                  </span>
                  <input
                    type="number"
                    min={minAmt}
                    step={stepAmt}
                    value={quickAmount}
                    onChange={(e) => setQuickAmount(e.target.value)}
                    placeholder={`Min ${minAmt}`}
                    className="w-full pl-7 pr-3 py-3 bg-[#FAF7F2] border border-[#E5D7C3] rounded-xl text-xs sm:text-sm font-bold text-[#930303] focus:outline-none focus:border-[#930303]"
                  />
                </div>
                <input
                  type="tel"
                  value={quickPhone}
                  onChange={(e) => setQuickPhone(e.target.value)}
                  placeholder="Mobile Number (10 digits)"
                  className="w-full px-4 py-3 bg-[#FAF7F2] border border-[#E5D7C3] rounded-xl text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-[#930303]"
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
      <section className="py-14 sm:py-20 bg-[#FFFCF7] border-b border-[#E7DCCB]">
        <div className="container-bl max-w-6xl">
          <div className="text-center max-w-xl mx-auto mb-11">
            <div className="inline-flex items-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.24em] text-[#9C7D46]">
              <span className="w-6 h-px bg-[#C9A44A]/70" />
              <span>The Royal Advantage</span>
              <span className="w-6 h-px bg-[#C9A44A]/70" />
            </div>
            <h2 className="font-display text-3xl sm:text-[36px] font-bold text-[#930303] mt-1.5 leading-tight">
              Why Shagun Gullak?
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-2 leading-relaxed">
              A disciplined heritage gold &amp; diamond purchase plan crafted for effortless celebrations and complete family peace of mind.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 lg:gap-7">
            {/* Pillar 01 */}
            <div className="group relative p-6 sm:p-7 rounded-2xl bg-[#FAF7F2] border border-[#E5D7C3] hover:border-[#C9A44A] hover:bg-white transition-colors duration-300 flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-full bg-[#FFFCF7] border border-[#D8C7AE] text-[#930303] group-hover:bg-[#930303] group-hover:border-[#930303] group-hover:text-[#F8E4A8] flex items-center justify-center transition-colors duration-300">
                <MonthlyCalendarIcon size={28} />
              </div>
              <span className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#9C7D46]">
                01 • Flexible Start
              </span>
              <h3 className="font-display text-xl font-bold text-stone-900 group-hover:text-[#930303] transition-colors mt-1">
                Plan Ahead
              </h3>
              <p className="text-xs sm:text-[13px] text-stone-600 leading-relaxed mt-2 flex-1">
                Subscribe from just {formatINR(minAmt)}/month (multiples of ₹{stepAmt}) to effortlessly build towards high-value jewellery purchases.
              </p>
              <div className="w-full pt-3.5 mt-5 border-t border-[#E6DAC7]/80 text-[11px] font-semibold text-[#930303]">
                Starts from {formatINR(minAmt)}/month
              </div>
            </div>

            {/* Pillar 02 */}
            <div className="group relative p-6 sm:p-7 rounded-2xl bg-[#FAF7F2] border border-[#E5D7C3] hover:border-[#C9A44A] hover:bg-white transition-colors duration-300 flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-full bg-[#FFFCF7] border border-[#D8C7AE] text-[#930303] group-hover:bg-[#930303] group-hover:border-[#930303] group-hover:text-[#F8E4A8] flex items-center justify-center transition-colors duration-300">
                <NomineeShieldIcon size={28} />
              </div>
              <span className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#9C7D46]">
                02 • Family Security
              </span>
              <h3 className="font-display text-xl font-bold text-stone-900 group-hover:text-[#930303] transition-colors mt-1">
                For Special Moments
              </h3>
              <p className="text-xs sm:text-[13px] text-stone-600 leading-relaxed mt-2 flex-1">
                Ideal for Bridal Trousseau, Anniversaries, Dhanteras &amp; Birthdays with full nominee protection for peace of mind.
              </p>
              <div className="w-full pt-3.5 mt-5 border-t border-[#E6DAC7]/80 text-[11px] font-semibold text-[#930303]">
                100% Nominee Protected
              </div>
            </div>

            {/* Pillar 03 */}
            <div className="group relative p-6 sm:p-7 rounded-2xl bg-[#FAF7F2] border border-[#E5D7C3] hover:border-[#C9A44A] hover:bg-white transition-colors duration-300 flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-full bg-[#FFFCF7] border border-[#D8C7AE] text-[#930303] group-hover:bg-[#930303] group-hover:border-[#930303] group-hover:text-[#F8E4A8] flex items-center justify-center transition-colors duration-300">
                <BonusVaultIcon size={28} />
              </div>
              <span className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#9C7D46]">
                03 • Guaranteed Maturity
              </span>
              <h3 className="font-display text-xl font-bold text-stone-900 group-hover:text-[#930303] transition-colors mt-1">
                Special 10+1 Discount
              </h3>
              <p className="text-xs sm:text-[13px] text-stone-600 leading-relaxed mt-2 flex-1">
                Pay 10 installments on time &amp; enjoy 100% special discount equal to one monthly installment in the 11th month.
              </p>
              <div className="w-full pt-3.5 mt-5 border-t border-[#E6DAC7]/80 text-[11px] font-semibold text-[#930303]">
                11th Month 100% Free Bonus
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. HOW DOES IT WORK? (3 EASY STEPS — L-BRANCH ANIMATED COMPONENT) */}
      <GullakHowItWorks />

      {/* 4. INTERACTIVE SHAGUN GULLAK CALCULATOR */}
      <section className="py-14 sm:py-20 bg-[#FFFCF7] border-b border-[#E7DCCB]">
        <div className="container-bl max-w-5xl">
          <div className="text-center max-w-xl mx-auto mb-10">
            <div className="inline-flex items-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.24em] text-[#9C7D46]">
              <span className="w-6 h-px bg-[#C9A44A]/70" />
              <span>10+1 Value Preview</span>
              <span className="w-6 h-px bg-[#C9A44A]/70" />
            </div>
            <h2 className="font-display text-3xl sm:text-[36px] font-bold text-[#930303] mt-1.5 leading-tight">
              Shagun Gullak 10+1 Calculator
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-1.5">
              Slide or enter your monthly installment to preview your total jewellery value
            </p>
          </div>

          <div className="bg-[#FAF7F2] rounded-3xl border border-[#E5D7C3] p-6 sm:p-9 grid md:grid-cols-2 gap-8 lg:gap-10 items-center">
            {/* Left Controls & Donut Chart */}
            <div className="space-y-6">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-700 mb-2.5">
                  Monthly Installment Amount
                </label>

                {/* Compact Amount Box + Start Button */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative w-44 sm:w-48">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#930303]">
                      ₹
                    </span>
                    <input
                      type="number"
                      min={minAmt}
                      step={stepAmt}
                      max={maxAmt}
                      value={calcAmount}
                      onChange={(e) => setCalcAmount(Number(e.target.value))}
                      className="w-full pl-8 pr-3 py-2.5 bg-white border border-[#DECBB0] rounded-xl text-base font-bold text-[#930303] focus:outline-none focus:border-[#930303]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const safeAmt = Math.max(minAmt, Number(calcAmount) || minAmt);
                      setQuickAmount(safeAmt);
                      setEnrollOpen(true);
                    }}
                    className="px-6 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white rounded-xl text-xs font-bold tracking-wider uppercase transition-colors cursor-pointer"
                  >
                    Start Now
                  </button>
                </div>

                {/* Quick Amount Presets */}
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {(config?.quickAmountPresets || [2000, 5000, 10000, 25000]).map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setCalcAmount(amt)}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                        Number(calcAmount) === amt
                          ? 'bg-[#930303] text-white border-[#930303]'
                          : 'bg-[#FFFCF7] text-stone-700 border-[#E2D4BF] hover:border-[#930303]'
                      }`}
                    >
                      {formatINR(amt)}
                    </button>
                  ))}
                </div>

                <input
                  type="range"
                  min={minAmt}
                  max={sliderMax}
                  step={stepAmt}
                  value={Math.min(sliderMax, Math.max(minAmt, Number(calcAmount) || minAmt))}
                  onChange={(e) => setCalcAmount(Number(e.target.value))}
                  className="w-full mt-4 accent-[#930303] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-medium text-[#9C7D46] mt-1">
                  <span>{formatINR(minAmt)}</span>
                  <span>{formatINR(sliderMax)}</span>
                </div>
              </div>

              {/* Pie / Donut Visual (Harmonized Gold + Royal Crimson Palette) */}
              <div className="flex items-center justify-center sm:justify-start gap-6 pt-2">
                <div className="relative w-36 h-36 sm:w-40 sm:h-40 shrink-0">
                  <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
                    <circle cx="80" cy="80" r={radius} fill="none" stroke="#E8DAC3" strokeWidth="20" />
                    <circle
                      cx="80"
                      cy="80"
                      r={radius}
                      fill="none"
                      stroke="#930303"
                      strokeWidth="20"
                      strokeLinecap="round"
                      strokeDasharray={`${bonusDash} ${circumference}`}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[9px] text-[#9C7D46] uppercase tracking-wider font-bold">Total Worth</span>
                    <span className="font-display text-base font-bold text-[#930303] mt-0.5">
                      {formatINR(calcStats.totalWorth)}
                    </span>
                  </div>
                </div>
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 rounded-full bg-[#E8DAC3] border border-[#D4C0A1] shrink-0" />
                    <span className="text-stone-700">
                      You Pay ({calcStats.months} mo): <strong className="text-stone-900">{formatINR(calcStats.paid)}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 rounded-full bg-[#930303] shrink-0" />
                    <span className="text-stone-700">
                      Special Bonus ({calcStats.bonusPct}%): <strong className="text-[#930303]">{formatINR(calcStats.bonus)}</strong>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Summary & Early Redemption Switch */}
            <div className="bg-[#FFFCF7] rounded-2xl border border-[#E5D7C3] p-5 sm:p-6 space-y-5">
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-2 border-b border-[#EFE5D5]">
                  <span className="text-stone-600">Your Total Payment ({calcStats.months} months)</span>
                  <strong className="text-stone-900">{formatINR(calcStats.paid)}</strong>
                </div>
                <div className="flex justify-between py-2 border-b border-[#EFE5D5]">
                  <span className="text-[#930303] font-medium">
                    {calcStats.bonusPct}% Bonus in {calcStats.redemptionMonthLabel}
                  </span>
                  <strong className="text-[#930303]">+{formatINR(calcStats.bonus)}</strong>
                </div>
                <div className="flex justify-between py-2.5 items-center">
                  <span className="font-bold text-stone-900">Buy Jewellery Worth</span>
                  <span className="font-display text-2xl font-bold text-[#930303]">
                    {formatINR(calcStats.totalWorth)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-[11px] bg-[#FAF7F2] border border-[#DECBB0] px-3.5 py-2.5 rounded-xl">
                  <span className="text-stone-700 font-medium">Effective Discount Advantage</span>
                  <strong className="text-[#930303]">{calcStats.effectiveDiscountPct}% Extra Benefit</strong>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#9C7D46] mb-2.5">
                  Preview Redemption Milestones
                </p>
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
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        calcTier === opt.id
                          ? 'bg-[#930303] text-white border-[#930303]'
                          : 'bg-[#FAF7F2] text-stone-800 border-[#E5D7C3] hover:border-[#C9A44A]'
                      }`}
                    >
                      <div className="text-[11px] font-bold">{opt.title}</div>
                      <div className={`text-[10px] ${calcTier === opt.id ? 'text-white/85' : 'text-stone-500'}`}>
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
