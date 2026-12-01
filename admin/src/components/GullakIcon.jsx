import React from 'react';

/**
 * Custom transparent-background Shagun Gullak SVG Icon
 * Matches Lucide icon sizing & inherits currentColor cleanly with gold coin accent.
 */
export const GullakIcon = ({ size = 18, className = '', strokeWidth = 1.85 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Floating Shagun Coin dropping into pot */}
    <circle cx="12" cy="4.5" r="2.2" stroke="currentColor" strokeWidth={strokeWidth} />
    <path d="M12 3.6V5.4" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    {/* Gullak Pot Rim */}
    <path
      d="M8.5 8.5H15.5C15.5 9.6 14.3 10.2 12 10.2C9.7 10.2 8.5 9.6 8.5 8.5Z"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    {/* Coin Slot */}
    <path d="M10.2 8.5H13.8" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    {/* Traditional Matka / Gullak Body */}
    <path
      d="M9 10.2C6.4 11.4 4.8 13.8 4.8 16.3C4.8 19.3 7.5 21.2 12 21.2C16.5 21.2 19.2 19.3 19.2 16.3C19.2 13.8 17.6 11.4 15 10.2"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Auspicious Garland Arc */}
    <path
      d="M7.3 15.2C8.7 16.5 10.3 17.1 12 17.1C13.7 17.1 15.3 16.5 16.7 15.2"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </svg>
);

export default GullakIcon;
