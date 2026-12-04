import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Gift } from 'lucide-react';
import { ShagunGullakLogoIcon } from './GullakIcons';

/** Step 1: Crisp KYC Document & Verified Shield SVG (supports currentColor hover/active transitions) */
const KycDocIcon = ({ className = '' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Document outline */}
    <path
      d="M16 12C16 9.8 17.8 8 20 8H36.5L46 17.5V31"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M36 8V15.5C36 16.9 37.1 18 38.5 18H46"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M16 12V50C16 52.2 17.8 54 20 54H32"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    {/* KYC Avatar Circle */}
    <circle cx="25.5" cy="21.5" r="5" stroke="currentColor" strokeWidth="2.2" />
    {/* Document Details Lines */}
    <path d="M34 20H40.5M34 25H39" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M21 33H36M21 39.5H31.5M21 46H29" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    {/* Verified Shield Badge */}
    <path
      d="M44 33L53 36.6V43.8C53 49.4 49.1 54.4 44 56C38.9 54.4 35 49.4 35 43.8V36.6L44 33Z"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinejoin="round"
    />
    <path
      d="M40 44.5L42.8 47.3L48.3 41.6"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Step 2: Crisp Gift Ribbon Bow & Voucher SVG (supports currentColor hover/active transitions) */
const GiftVoucherIcon = ({ className = '' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Ribbon Bow Loops */}
    <path
      d="M32 21C27.5 13.5 19.5 11.5 17 15.5C15 18.8 19.8 22 28.5 22"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M32 21C36.5 13.5 44.5 11.5 47 15.5C49 18.8 44.2 22 35.5 22"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Bow Center Knot & Tails */}
    <rect x="29" y="19" width="6" height="5.5" rx="2" stroke="currentColor" strokeWidth="2.4" />
    <path
      d="M29.5 24.5L24 31.5M34.5 24.5L40 31.5"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
    />
    {/* Voucher Card Body with Notched Sides */}
    <path
      d="M13 24H51V31C48.8 31 47 32.8 47 35C47 37.2 48.8 39 51 39V48H13V39C15.2 39 17 37.2 17 35C17 32.8 15.2 31 13 31V24Z"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Voucher Text Lines */}
    <path d="M21 36.5H31.5M21 41.5H28.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
    {/* Rosette Star Seal */}
    <circle cx="43.5" cy="44.5" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" />
    <path
      d="M43.5 39.8L44.8 42.6L47.9 43L45.6 45.1L46.2 48.2L43.5 46.7L40.8 48.2L41.4 45.1L39.1 43L42.2 42.6L43.5 39.8Z"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
  </svg>
);

/** Step 3: Crisp Luxury Shopping Cart Icon carrying a Jewel Diamond */
const LuxuryCartIcon = ({ className = '' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Diamond inside Cart */}
    <path
      d="M27 21L31.5 15H43.5L48 21L37.5 31L27 21Z"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M27 21H48M34 15L32.5 21L37.5 31L42.5 21L41 15"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Cart Frame & Handle */}
    <path
      d="M8 15H14.5L21.5 41.5C22.1 43.8 24.1 45.4 26.5 45.4H48.5C50.7 45.4 52.6 43.9 53.2 41.8L57 25H17.5"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M22.5 35.5H52.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    {/* Cart Wheels */}
    <circle cx="26.5" cy="52.5" r="3.6" stroke="currentColor" strokeWidth="2.6" />
    <circle cx="47.5" cy="52.5" r="3.6" stroke="currentColor" strokeWidth="2.6" />
  </svg>
);

const STEPS = [
  {
    num: 1,
    numLabel: '01',
    tag: 'KYC & Email OTP',
    title: 'Complete KYC & Get Verified',
    desc: 'Submit your Aadhaar (Front & Back), PAN Card, Address & Nominee KYC documents via Email OTP. Once verified in 24–48 hours, receive an approval email to pay your 1st installment.',
    badgeText: 'Zero Upfront Fee',
    BadgeIcon: CheckCircle2,
    Icon: KycDocIcon,
    pathD: 'M -8 136 L 36 136 Q 52 136 52 120 L 52 70 Q 52 54 68 54 L 120 54',
    startX: -8,
    startY: 136,
    endY: 54,
  },
  {
    num: 2,
    numLabel: '02',
    tag: 'Earn 10+1 Bonus',
    title: 'Unlock Special Discounts',
    desc: 'Pay 10 monthly installments online or via Click to Pay. On 11th month maturity, receive a 100% installment bonus voucher (valid 7 months). Early redemption from 6th month onwards.',
    badgeText: '100% 11th Mo Gift',
    BadgeIcon: Gift,
    Icon: GiftVoucherIcon,
    pathD: 'M 0 180 L 120 180',
    startX: 0,
    startY: 180,
    endY: 180,
  },
  {
    num: 3,
    numLabel: '03',
    tag: 'Showroom & Online',
    title: 'Happy Jewellery Shopping!',
    desc: 'Apply your auto-issued voucher directly at BL Jewels Online Checkout or Showroom across diamond studded, gemstone, plain gold & preset solitaire jewellery.',
    badgeText: 'BIS 916 Hallmark',
    BadgeIcon: Award,
    Icon: LuxuryCartIcon,
    pathD: 'M -8 224 L 36 224 Q 52 224 52 240 L 52 290 Q 52 306 68 306 L 120 306',
    startX: -8,
    startY: 224,
    endY: 306,
  },
];

export const GullakHowItWorks = () => {
  const [activeStep, setActiveStep] = useState(1);
  const [isHovering, setIsHovering] = useState(false);

  // Automatic sequential highlight cycle 1 -> 2 -> 3 (pauses on user hover/focus)
  useEffect(() => {
    if (isHovering) return undefined;
    const timer = setInterval(() => {
      setActiveStep((prev) => (prev >= 3 ? 1 : prev + 1));
    }, 2600);
    return () => clearInterval(timer);
  }, [isHovering]);

  return (
    <section className="py-16 sm:py-24 bg-[#FAF7F2] border-b border-[#E7DCCB] overflow-hidden">
      <div className="container-bl max-w-6xl">
        {/* Zero-gap grid columns so SVG branches connect flush from Circle Hub -> Step Anchors */}
        <div className="grid grid-cols-1 md:grid-cols-[276px_92px_1fr] lg:grid-cols-[324px_116px_1fr] gap-y-0 items-center md:items-stretch">
          {/* 1. LEFT CIRCULAR MEDALLION HUB */}
          <div className="flex items-center justify-center relative z-10">
            <div className="relative w-64 h-64 md:w-[276px] md:h-[276px] lg:w-[324px] lg:h-[324px] flex items-center justify-center">
              {/* Outer Fine Dashed Halo (Right edge aligns directly with SVG x=0) */}
              <div className="gullak-orbit-ring absolute inset-0 rounded-full border border-dashed border-[#C9A44A]/75" />

              {/* Single Spacious Flat Editorial Circle closely framed inside halo */}
              <div className="relative w-[236px] h-[236px] md:w-[254px] md:h-[254px] lg:w-[298px] lg:h-[298px] rounded-full bg-[#FFFCF7] border border-[#D8C7AE] flex flex-col items-center justify-center px-7 py-6 text-center">
                <div className="w-11 h-11 rounded-full bg-[#FAF0ED] border border-[#E6D4CB] flex items-center justify-center mb-2.5">
                  <ShagunGullakLogoIcon size={24} className="text-[#930303]" />
                </div>

                <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#9C7D46]">
                  How It Works
                </span>

                <h2 className="font-display text-[30px] lg:text-[38px] font-bold text-[#930303] mt-1 leading-[1.08]">
                  3 easy steps
                </h2>

                <p className="text-xs lg:text-[13px] text-stone-600 mt-2.5 leading-relaxed max-w-[205px]">
                  to own the hallmarked jewellery your heart desires
                </p>

                <span className="mt-3.5 px-4 py-1 rounded-full bg-[#FAF7F2] border border-[#DECBB0] text-[10px] font-semibold tracking-wide text-stone-700">
                  10+1 Royal Plan
                </span>
              </div>

              {/* Mobile Bottom Connector Pin right on outer ring */}
              <span
                aria-hidden="true"
                className="md:hidden absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#930303] ring-4 ring-[#FAF7F2] z-20"
              />
            </div>
          </div>

          {/* 2. MIDDLE DESKTOP ARCHITECTURAL CONNECTOR (Spaced Branches, Animated Active Flow) */}
          <div className="hidden md:block relative h-full min-h-[360px]" aria-hidden="true">
            <svg
              viewBox="0 0 120 360"
              preserveAspectRatio="none"
              className="w-full h-full overflow-visible"
            >
              {STEPS.map((s) => {
                const isActive = activeStep === s.num;
                return (
                  <g key={s.num}>
                    {/* Base Connector Path */}
                    <path
                      d={s.pathD}
                      fill="none"
                      stroke={isActive ? '#930303' : '#D4C3AA'}
                      strokeWidth={isActive ? '1.8' : '1.25'}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                      className="transition-colors duration-300"
                    />
                    {/* Animated Flowing Gold Accent Dash on Currently Active Path */}
                    {isActive && (
                      <path
                        d={s.pathD}
                        fill="none"
                        stroke="#C9A44A"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray="10 18"
                        vectorEffect="non-scaling-stroke"
                        className="gullak-branch-flow"
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Left Origin Pins sitting flush on Circle's Outer Ring */}
            {STEPS.map((s) => {
              const isActive = activeStep === s.num;
              return (
                <div
                  key={`origin-${s.num}`}
                  style={{
                    left: `${(s.startX / 120) * 100}%`,
                    top: `${(s.startY / 360) * 100}%`,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#FAF7F2] transition-all duration-300 z-10 ${
                    isActive ? 'w-3 h-3 bg-[#930303]' : 'w-2 h-2 bg-[#C9A44A]'
                  }`}
                />
              );
            })}

            {/* Right Endpoint Pins connecting directly into Step Icons */}
            {STEPS.map((s) => {
              const isActive = activeStep === s.num;
              return (
                <div
                  key={`dot-${s.num}`}
                  style={{ top: `${(s.endY / 360) * 100}%` }}
                  className={`absolute right-0 translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#FAF7F2] transition-all duration-300 z-20 ${
                    isActive ? 'w-3 h-3 bg-[#930303]' : 'w-2 h-2 bg-[#C9A44A]'
                  }`}
                />
              );
            })}
          </div>

          {/* 3. RIGHT OPEN EDITORIAL STEPS (Cardless, Shadowless, Color-Changing Icons on Hover & Auto-Cycle) */}
          <div className="relative pt-8 md:pt-0 pl-8 md:pl-0 md:grid md:grid-rows-3 md:gap-y-5 lg:gap-y-6 space-y-6 md:space-y-0">
            {/* Mobile Only: Top stem from circle bottom dot + spine */}
            <div
              aria-hidden="true"
              className="md:hidden absolute left-3 top-0 bottom-16 w-[1.5px] bg-[#D4C3AA]"
            />
            <div
              aria-hidden="true"
              className="md:hidden absolute left-3 top-0 right-1/2 h-[1.5px] bg-[#D4C3AA]"
            />

            {STEPS.map((stepItem, index) => {
              const StepIcon = stepItem.Icon;
              const BadgeIcon = stepItem.BadgeIcon;
              const isActive = activeStep === stepItem.num;

              return (
                <div
                  key={stepItem.num}
                  onMouseEnter={() => {
                    setIsHovering(true);
                    setActiveStep(stepItem.num);
                  }}
                  onMouseLeave={() => setIsHovering(false)}
                  onFocus={() => {
                    setIsHovering(true);
                    setActiveStep(stepItem.num);
                  }}
                  onBlur={() => setIsHovering(false)}
                  onClick={() => setActiveStep(stepItem.num)}
                  className="relative flex flex-col justify-center cursor-pointer group"
                >
                  {/* Desktop Short Horizontal Lead-In Line directly into Icon Circle */}
                  <span
                    aria-hidden="true"
                    className={`hidden md:block absolute left-0 top-1/2 -translate-y-1/2 w-5 lg:w-6 h-[1.5px] transition-colors duration-300 ${
                      isActive ? 'bg-[#930303]' : 'bg-[#D4C3AA]'
                    }`}
                  />

                  {/* Mobile Horizontal Arm directly into Icon Circle */}
                  <span
                    aria-hidden="true"
                    className={`md:hidden absolute -left-5 top-1/2 -translate-y-1/2 w-5 h-[1.5px] transition-colors duration-300 ${
                      isActive ? 'bg-[#930303]' : 'bg-[#D4C3AA]'
                    }`}
                  />
                  <span
                    aria-hidden="true"
                    className={`md:hidden absolute -left-[24px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2 border-[#FAF7F2] transition-colors duration-300 ${
                      isActive ? 'bg-[#930303]' : 'bg-[#C9A44A]'
                    }`}
                  />

                  {/* Step Row Content (Zero Box / Zero Shadow / Color-Changing Medallion) */}
                  <div className="md:pl-5 lg:pl-6 py-2 flex items-center gap-4 sm:gap-5">
                    {/* Circular Icon Medallion (Switches Cream <-> Royal Crimson + Gold Stroke on Hover/Active) */}
                    <div
                      className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full shrink-0 flex items-center justify-center border transition-all duration-300 ${
                        isActive
                          ? 'bg-[#930303] border-[#930303] text-[#F8E4A8] scale-105'
                          : 'bg-[#FFFCF7] border-[#D8C7AE] text-[#930303] group-hover:bg-[#930303] group-hover:border-[#930303] group-hover:text-[#F8E4A8]'
                      }`}
                    >
                      <StepIcon className="w-8 h-8 sm:w-9 sm:h-9 transition-colors duration-300" />
                    </div>

                    {/* Clean Typography Hierarchy */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#9C7D46]">
                          <span className={isActive ? 'text-[#930303] transition-colors duration-300' : 'text-[#9C7D46] transition-colors duration-300'}>
                            Step {stepItem.numLabel}
                          </span>
                          <span className="text-stone-300">•</span>
                          <span>{stepItem.tag}</span>
                        </span>

                        <span
                          className={`hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full border transition-colors duration-300 ${
                            isActive
                              ? 'border-[#C9A44A] bg-[#FFFCF7] text-[#930303]'
                              : 'border-[#E4D7C4] bg-[#FFFCF7] text-stone-700'
                          }`}
                        >
                          <BadgeIcon size={12} className="text-[#930303]" />
                          {stepItem.badgeText}
                        </span>
                      </div>

                      <h4
                        className={`font-display font-bold text-base sm:text-lg leading-snug transition-colors duration-300 ${
                          isActive ? 'text-[#930303]' : 'text-stone-900 group-hover:text-[#930303]'
                        }`}
                      >
                        {stepItem.title}
                      </h4>

                      <p className="text-xs sm:text-[13px] text-stone-600 mt-1 leading-relaxed">
                        {stepItem.desc}
                      </p>
                    </div>
                  </div>

                  {/* Subtle Fine Hairline Divider Between Steps */}
                  {index < STEPS.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="hidden md:block absolute -bottom-2.5 lg:-bottom-3 left-20 lg:left-[96px] right-0 h-px bg-[#E6DAC7]"
                    />
                  )}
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
