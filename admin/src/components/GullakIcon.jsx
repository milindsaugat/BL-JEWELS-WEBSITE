import React from 'react';

/**
 * Official BL Jewels Shagun Gullak Icon for Admin Panel:
 * - Normal state: /images/gullak-normal.png (GULLLAK1.png, bold)
 * - Hover state:  /images/gullak-hover.png  (GULLAK.png, bold crimson)
 * - Active maroon pill state: automatically inverted to crisp white via CSS
 */
export const GullakIcon = ({ size = 18, className = '' }) => (
  <span
    style={{ width: size, height: size }}
    className={`gullak-swap-icon relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
    aria-hidden="true"
  >
    <img
      src="/images/gullak-normal.png?v=2"
      alt="Shagun Gullak"
      className="gullak-img-normal w-full h-full object-contain"
    />
    <img
      src="/images/gullak-hover.png?v=2"
      alt=""
      className="gullak-img-hover w-full h-full object-contain absolute inset-0"
    />
  </span>
);

export default GullakIcon;
