import React from 'react';

export default function SplashScreen({ fading }) {
  return (
    <div
      className={`fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden bg-[#FAFAFA] px-6 transition-opacity duration-[450ms] ease-out dark:bg-[#050507] ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Subtle central diffuse ambient light halo */}
      <div className="splash-halo-light splash-halo-dark pointer-events-none absolute inset-0" />

      <div className="relative flex flex-col items-center">
        {/* Precision SVG Vector Trace Emblem */}
        <svg
          width="80"
          height="80"
          viewBox="0 0 80 80"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="meridianCoreGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.45" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Outer orbital ring */}
          <circle
            cx="40"
            cy="40"
            r="24"
            className="meridian-trace-ring stroke-[#09090B] dark:stroke-[#FAFAFA]"
            strokeWidth="1.3"
            transform="rotate(-90 40 40)"
          />

          {/* Tilted elliptical orbital arc */}
          <ellipse
            cx="40"
            cy="40"
            rx="31"
            ry="10.5"
            transform="rotate(-26 40 40)"
            className="meridian-trace-ellipse stroke-[#09090B]/65 dark:stroke-[#FAFAFA]/70"
            strokeWidth="1.1"
          />

          {/* Vertical meridian axis */}
          <line
            x1="40"
            y1="8"
            x2="40"
            y2="72"
            className="meridian-trace-axis stroke-[#09090B] dark:stroke-[#FAFAFA]"
            strokeWidth="1.3"
            strokeLinecap="round"
          />

          {/* Luminous core */}
          <g className="meridian-core-reveal text-[#09090B] dark:text-[#FAFAFA]">
            <circle cx="40" cy="40" r="8.5" fill="url(#meridianCoreGlow)" />
            <circle cx="40" cy="40" r="2.7" fill="currentColor" />
          </g>
        </svg>

        {/* Impact Wordmark (blur-to-sharp + fade-in, zero subtitle) */}
        <h1 className="meridian-title-reveal mt-7 pl-[0.38em] text-[15px] font-medium uppercase tracking-[0.38em] text-[#09090B] dark:text-[#FAFAFA]">
          MERIDIAN
        </h1>

        {/* Ultra-thin 1px gliding light beam */}
        <div className="mt-7 h-[1px] w-44 overflow-hidden bg-black/[0.08] dark:bg-white/[0.08]">
          <div className="meridian-beam h-full w-20 bg-gradient-to-r from-transparent via-[#09090B] to-transparent dark:via-[#FAFAFA]" />
        </div>
      </div>
    </div>
  );
}
