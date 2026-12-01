import React from 'react';

/**
 * Custom Transparent-Background Icons for BL Jewels Shagun Gullak 10+1 Plan.
 * Designed with zero background box fill so they float crisply on ivory, white, or crimson surfaces.
 */

export const ShagunGullakLogoIcon = ({ size = 24, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Falling Shagun Gold Coin */}
    <circle cx="16" cy="5.5" r="3" stroke="#C9A44A" strokeWidth="1.9" />
    <path d="M16 4.2V6.8" stroke="#C9A44A" strokeWidth="1.6" strokeLinecap="round" />
    {/* Ornate Collar Rim */}
    <path
      d="M11 10.8H21C21 12.2 19.3 13 16 13C12.7 13 11 12.2 11 10.8Z"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    <path d="M13.5 10.8H18.5" stroke="#C9A44A" strokeWidth="1.7" strokeLinecap="round" />
    {/* Traditional Matka Gullak Body */}
    <path
      d="M11.8 13C8 14.7 6 18 6 21.5C6 25.8 10 28.5 16 28.5C22 28.5 26 25.8 26 21.5C26 18 24 14.7 20.2 13"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Auspicious Garland Motif */}
    <path
      d="M9.5 19.8C11.4 21.6 13.6 22.5 16 22.5C18.4 22.5 20.6 21.6 22.5 19.8"
      stroke="#C9A44A"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle cx="16" cy="24.8" r="1.1" fill="#C9A44A" />
  </svg>
);

export const MonthlyCalendarIcon = ({ size = 28, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="4.5" y="7" width="23" height="20.5" rx="4" stroke="currentColor" strokeWidth="1.8" />
    <path d="M4.5 13H27.5" stroke="currentColor" strokeWidth="1.8" />
    <path d="M10.5 4.5V8.5M21.5 4.5V8.5" stroke="#C9A44A" strokeWidth="1.9" strokeLinecap="round" />
    <circle cx="16" cy="20" r="4" stroke="#C9A44A" strokeWidth="1.8" />
    <path d="M14.6 20L15.6 21L17.6 18.8" stroke="#C9A44A" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const BonusVaultIcon = ({ size = 28, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M6.5 12L11 6.5H21L25.5 12L16 25.5L6.5 12Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M6.5 12H25.5" stroke="#C9A44A" strokeWidth="1.7" />
    <path d="M11 6.5L13.5 12L16 25.5L18.5 12L21 6.5" stroke="#C9A44A" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);

export const NomineeShieldIcon = ({ size = 28, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M16 4.5L25.5 8.5V15.5C25.5 21.5 21.4 25.8 16 27.8C10.6 25.8 6.5 21.5 6.5 15.5V8.5L16 4.5Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <circle cx="16" cy="14" r="2.6" stroke="#C9A44A" strokeWidth="1.7" />
    <path d="M11.8 20.5C12.6 18.6 14.2 17.8 16 17.8C17.8 17.8 19.4 18.6 20.2 20.5" stroke="#C9A44A" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);
