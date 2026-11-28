import React from 'react';

/**
 * Futuristic orbital Meridian emblem:
 * Thin orbital ring + tilted precision elliptical arc + vertical meridian axis + luminous core.
 */
export default function BrandMark({ size = 32, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="22"
        cy="22"
        r="12.5"
        className="stroke-[#09090B] dark:stroke-[#FAFAFA]"
        strokeWidth="1.4"
      />
      <ellipse
        cx="22"
        cy="22"
        rx="16"
        ry="5.5"
        transform="rotate(-26 22 22)"
        className="stroke-[#09090B]/65 dark:stroke-[#FAFAFA]/70"
        strokeWidth="1.15"
      />
      <line
        x1="22"
        y1="4.5"
        x2="22"
        y2="39.5"
        className="stroke-[#09090B] dark:stroke-[#FAFAFA]"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle
        cx="22"
        cy="22"
        r="2.2"
        className="fill-[#09090B] dark:fill-[#FAFAFA]"
      />
    </svg>
  );
}
