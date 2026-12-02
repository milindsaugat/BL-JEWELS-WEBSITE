import React, { useEffect, useState } from 'react';
import { ShieldCheck, Sparkles, ShoppingBag, CheckCircle2 } from 'lucide-react';
import { ShagunGullakLogoIcon } from './GullakIcons';

const STEPS = [
  {
    num: 1,
    tag: 'Step 01 • KYC & Email OTP',
    title: 'Complete KYC & Get Verified (24–48 Hrs)',
    desc: 'Submit your Aadhaar (Front & Back), PAN Card, Address & Nominee KYC documents via Email OTP. Once verified in 24–48 hours, receive an approval email to pay your 1st installment.',
    badgeText: 'Zero Upfront Fee',
    Icon: ShieldCheck,
    pathD: 'M 6 150 L 36 150 Q 48 150 48 138 L 48 57 Q 48 45 60 45 L 114 45',
    endY: 45,
  },
  {
    num: 2,
    tag: 'Step 02 • Earn 10+1 Bonus',
    title: 'Unlock Special Discounts',
    desc: 'Pay 10 monthly installments online or via Click to Pay. On 11th month maturity, receive a 100% installment bonus voucher (valid 7 months). Early redemption from 6th month onwards.',
    badgeText: '100% 11th Mo Gift',
    Icon: Sparkles,
    pathD: 'M 6 150 L 114 150',
    endY: 150,
  },
  {
    num: 3,
    tag: 'Step 03 • Showroom & Online',
    title: 'Happy Jewellery Shopping!',
    desc: 'Apply your auto-issued voucher directly at BL Jewels Online Checkout or Showroom across diamond studded, gemstone, plain gold & preset solitaire jewellery.',
    badgeText: 'BIS 916 Hallmark',
    Icon: ShoppingBag,
    pathD: 'M 6 150 L 36 150 Q 48 150 48 162 L 48 243 Q 48 255 60 255 L 114 255',
    endY: 255,
  },
];

export const GullakHowItWorks = () => {
  const [activeStep, setActiveStep] = useState(1);
  const [isHovering, setIsHovering] = useState(false);

  // Subtle auto-highlight cycle across steps 1 -> 2 -> 3 unless user hovers a card
  useEffect(() => {
    if (isHovering) return undefined;
    const timer = setInterval(() => {
      setActiveStep((prev) => (prev >= 3 ? 1 : prev + 1));
    }, 2800);
    return () => clearInterval(timer);
  }, [isHovering]);

  return (
    <section className="py-14 sm:py-20 bg-gradient-to-b from-[#FAF7F2] via-[#FBF5EC] to-[#FAF7F2] border-b border-stone-200 overflow-hidden">
      <div className="container-bl max-w-6xl">
        {/* Desktop: 3-Column Branch Layout (Circle Hub | Animated SVG L-Lines | 3 Stacked Cards) */}
        <div className="grid grid-cols-1 md:grid-cols-[260px_88px_1fr] lg:grid-cols-[300px_120px_1fr] gap-y-6 md:gap-y-0 items-center md:items-stretch">
          {/* 1. LEFT CIRCULAR MEDALLION HUB */}
          <div className="flex items-center justify-center relative z-10">
            <div className="relative w-60 h-60 sm:w-64 sm:h-64 lg:w-72 lg:h-72 flex items-center justify-center">
              {/* Outer Rotating Gold Dashed Halo */}
              <div className="gullak-orbit-ring absolute inset-0 rounded-full border-2 border-dashed border-[#C9A44A]/55" />
              <div className="absolute inset-2.5 rounded-full border border-[#930303]/15" />

              {/* Center Royal Circle */}
              <div className="relative w-52 h-52 sm:w-56 sm:h-56 lg:w-60 lg:h-60 rounded-full bg-white border-2 border-[#C9A44A]/45 shadow-[0_18px_50px_rgba(147,3,3,0.08)] flex flex-col items-center justify-center p-6 text-center">
                <div className="w-11 h-11 rounded-2xl bg-[#FAF0ED] border border-[#930303]/15 flex items-center justify-center mb-2 shadow-2xs">
                  <ShagunGullakLogoIcon size={28} className="text-[#930303]" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#9C7D46]">
                  How It Works
                </span>
                <h2 className="font-display text-3xl lg:text-[34px] font-bold text-[#930303] mt-0.5 leading-tight">
                  3 easy steps
                </h2>
                <p className="text-xs text-stone-600 mt-1.5 leading-relaxed max-w-[185px]">
                  to own the hallmarked jewellery your heart desires
                </p>
                <span className="mt-2.5 px-3 py-0.5 rounded-full bg-[#FAF7F2] border border-[#C9A44A]/40 text-[10px] font-bold text-stone-800">
                  10+1 Royal Plan
                </span>
              </div>

              {/* Right-Side Origin Connector Hub Dot (Desktop) */}
              <span
                aria-hidden="true"
                className="hidden md:flex absolute -right-1 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#930303] border-4 border-[#FAF7F2] shadow-md items-center justify-center z-20"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F3D999] animate-ping" />
              </span>

              {/* Bottom Origin Hub Dot (Mobile) */}
              <span
                aria-hidden="true"
                className="md:hidden absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#930303] border-[3px] border-[#FAF7F2] shadow-md z-20"
              />
            </div>
          </div>

          {/* 2. MIDDLE DESKTOP ANIMATED SVG TREE CONNECTOR (Top L-up, Center Straight, Bottom L-down) */}
          <div className="hidden md:block relative h-full min-h-[300px]" aria-hidden="true">
            <svg
              viewBox="0 0 120 300"
              preserveAspectRatio="none"
              className="w-full h-full overflow-visible"
            >
              <defs>
                <linearGradient id="gullakBranchGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#930303" />
                  <stop offset="50%" stopColor="#C9A44A" />
                  <stop offset="100%" stopColor="#930303" />
                </linearGradient>
              </defs>

              {STEPS.map((s) => {
                const isActive = activeStep === s.num;
                return (
                  <g key={s.num}>
                    {/* Soft Base L-Shape / Center Track */}
                    <path
                      d={s.pathD}
                      fill="none"
                      stroke={isActive ? 'rgba(147,3,3,0.32)' : '#E5D8C7'}
                      strokeWidth={isActive ? '2.8' : '2'}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                      className="transition-all duration-300"
                    />
                    {/* Continuous Animated Flowing Light Dash along the L-branch */}
                    <path
                      d={s.pathD}
                      fill="none"
                      stroke="url(#gullakBranchGrad)"
                      strokeWidth={isActive ? '3.2' : '2.2'}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="10 14"
                      vectorEffect="non-scaling-stroke"
                      className={`gullak-branch-flow ${isActive ? 'opacity-100' : 'opacity-55'}`}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Hub Junction Dot + Endpoint Dots Aligning Seamlessly into Cards */}
            <div
              className="w-2.5 h-2.5 rounded-full bg-[#C9A44A] ring-4 ring-[#FAF7F2] shadow-xs absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2"
            />
            {STEPS.map((s) => {
              const isActive = activeStep === s.num;
              return (
                <div
                  key={`dot-${s.num}`}
                  style={{ top: `${(s.endY / 300) * 100}%` }}
                  className={`absolute right-0 translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-[#FAF7F2] transition-all duration-300 z-10 ${
                    isActive ? 'bg-[#930303] scale-125 shadow-[0_0_0_5px_rgba(201,164,74,0.35)]' : 'bg-[#C9A44A]'
                  }`}
                />
              );
            })}
          </div>

          {/* 3. RIGHT 3 STEP CARDS (With Mobile L-Shape Connector Spine on < md) */}
          <div className="relative pl-8 md:pl-0 md:grid md:grid-rows-3 gap-4 sm:gap-5 space-y-4 md:space-y-0">
            {/* Mobile Only: Vertical Stem + Flowing Beam */}
            <div
              aria-hidden="true"
              className="md:hidden absolute left-3 top-0 bottom-8 w-[2.5px] rounded-full bg-[#E5D8C7] overflow-hidden"
            >
              <div className="gullak-line-beam w-full h-24 rounded-full" />
            </div>

            {STEPS.map((stepItem) => {
              const Icon = stepItem.Icon;
              const isActive = activeStep === stepItem.num;
              return (
                <div
                  key={stepItem.num}
                  onMouseEnter={() => {
                    setIsHovering(true);
                    setActiveStep(stepItem.num);
                  }}
                  onMouseLeave={() => setIsHovering(false)}
                  onClick={() => setActiveStep(stepItem.num)}
                  className="relative group"
                >
                  {/* Mobile Only: Horizontal L-Branch Arm into each card */}
                  <span
                    aria-hidden="true"
                    className={`md:hidden absolute -left-5 top-8 w-5 h-[2.5px] transition-colors duration-300 ${
                      isActive ? 'bg-[#930303]' : 'bg-[#DFD1BF]'
                    }`}
                  />
                  <span
                    aria-hidden="true"
                    className={`md:hidden absolute -left-[23px] top-[27px] w-3 h-3 rounded-full border-2 border-[#FAF7F2] transition-all ${
                      isActive ? 'bg-[#930303] scale-110' : 'bg-[#C9A44A]'
                    }`}
                  />

                  {/* Card Surface */}
                  <div
                    className={`h-full rounded-2xl p-4 sm:p-5 bg-white border transition-all duration-300 flex items-start gap-3.5 sm:gap-4 cursor-pointer ${
                      isActive
                        ? 'border-[#C9A44A] shadow-[0_14px_34px_rgba(147,3,3,0.10)] md:translate-x-1'
                        : 'border-stone-200/90 shadow-xs hover:border-[#C9A44A]/70'
                    }`}
                  >
                    {/* Step Number Badge + UI Icon */}
                    <div className="flex flex-col items-center gap-1.5 shrink-0">
                      <span
                        className={`w-9 h-9 rounded-full font-bold text-xs flex items-center justify-center transition-all duration-300 ${
                          isActive
                            ? 'bg-gradient-to-br from-[#930303] to-[#6E0202] text-white shadow-md scale-105 ring-4 ring-[#C9A44A]/25'
                            : 'bg-[#FAF0ED] text-[#930303] border border-[#930303]/20'
                        }`}
                      >
                        {stepItem.num}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#9C7D46] bg-[#FAF7F2] px-2.5 py-0.5 rounded-full border border-[#E9DEC9]">
                          <Icon size={11} className="text-[#930303]" />
                          {stepItem.tag}
                        </span>
                        <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 size={10} />
                          {stepItem.badgeText}
                        </span>
                      </div>

                      <h4
                        className={`font-display font-bold text-sm sm:text-base transition-colors ${
                          isActive ? 'text-[#930303]' : 'text-stone-900'
                        }`}
                      >
                        {stepItem.title}
                      </h4>
                      <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                        {stepItem.desc}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default GullakHowItWorks;
