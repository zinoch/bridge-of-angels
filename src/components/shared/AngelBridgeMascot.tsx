import React from 'react';

interface AngelBridgeMascotProps {
  compact?: boolean;
  className?: string;
}

/**
 * Minimal, serene animated SVG mark:
 * 5 floating warm-tone universal voting/game symbols (○ approve, △ debate, × pass)
 * drifting gently over the suspension bridge. Zero external image assets.
 */
export const AngelBridgeMascot: React.FC<AngelBridgeMascotProps> = ({
  compact = false,
  className = '',
}) => {
  return (
    <div
      className={`inline-flex items-center justify-center select-none ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 220 76"
        width={compact ? 148 : 204}
        height={compact ? 51 : 70}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible"
      >
        <style>{`
          @keyframes boaMarkBob {
            0%, 100% { transform: translateY(0px); opacity: 0.88; }
            50% { transform: translateY(-4px); opacity: 1; }
          }
          .boa-m1 { animation: boaMarkBob 3.1s ease-in-out infinite 0s; }
          .boa-m2 { animation: boaMarkBob 3.4s ease-in-out infinite 0.55s; }
          .boa-m3 { animation: boaMarkBob 3.0s ease-in-out infinite 1.1s; }
          .boa-m4 { animation: boaMarkBob 3.5s ease-in-out infinite 1.65s; }
          .boa-m5 { animation: boaMarkBob 3.2s ease-in-out infinite 2.2s; }
          @media (prefers-reduced-motion: reduce) {
            .boa-m1, .boa-m2, .boa-m3, .boa-m4, .boa-m5 { animation: none; }
          }
        `}</style>

        {/* Soft ambient warm glow above bridge */}
        <ellipse cx="110" cy="24" rx="46" ry="16" fill="#D96B43" fillOpacity="0.06" />

        {/* Subtle vertical suspender cables */}
        <g stroke="#1C1917" strokeOpacity="0.13" strokeWidth="1.2" strokeLinecap="round">
          <line x1="70" y1="45" x2="70" y2="59" />
          <line x1="86" y1="52" x2="86" y2="59" />
          <line x1="110" y1="55" x2="110" y2="59" />
          <line x1="134" y1="52" x2="134" y2="59" />
          <line x1="150" y1="45" x2="150" y2="59" />
        </g>

        {/* Terracotta suspension bridge towers */}
        <g stroke="#D96B43" strokeWidth="2.8" strokeLinecap="round">
          <line x1="56" y1="33" x2="56" y2="65" />
          <line x1="164" y1="33" x2="164" y2="65" />
        </g>
        <g stroke="#D96B43" strokeWidth="1.9" strokeLinecap="round" strokeOpacity="0.65">
          <line x1="52" y1="41" x2="60" y2="41" />
          <line x1="160" y1="41" x2="168" y2="41" />
        </g>

        {/* Main suspension cables */}
        <path
          d="M22 59 Q42 51 56 36 Q110 73 164 36 Q178 51 198 59"
          stroke="#D96B43"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />

        {/* Champagne-gold bridge deck */}
        <line
          x1="18"
          y1="60"
          x2="202"
          y2="60"
          stroke="#C8963E"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {/* Minimal bay shimmer */}
        <line x1="74" y1="69" x2="104" y2="69" stroke="#C8963E" strokeOpacity="0.3" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="114" y1="69" x2="146" y2="69" stroke="#D96B43" strokeOpacity="0.22" strokeWidth="1.5" strokeLinecap="round" />

        {/* 5 floating universal boardroom/game symbols (○ △ ×) in harmonious warm tones */}
        {/* 1. Far left — ○ (Warm Apricot) */}
        <g className="boa-m1" stroke="#E89265" strokeWidth="2" strokeLinecap="round">
          <circle cx="74" cy="27" r="4.2" />
        </g>

        {/* 2. Mid left — △ (Champagne Gold) */}
        <g className="boa-m2" stroke="#C8963E" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="92,16.5 97.2,26 86.8,26" />
        </g>

        {/* 3. Center focal — ○ (Terracotta Coral) */}
        <g className="boa-m3" stroke="#D96B43" strokeWidth="2.5" strokeLinecap="round">
          <circle cx="110" cy="18.5" r="6" />
        </g>

        {/* 4. Mid right — × (Warm Sand Gold) */}
        <g className="boa-m4" stroke="#D4A359" strokeWidth="2.1" strokeLinecap="round">
          <line x1="124" y1="17.5" x2="132" y2="25.5" />
          <line x1="132" y1="17.5" x2="124" y2="25.5" />
        </g>

        {/* 5. Far right — △ (Muted Sienna) */}
        <g className="boa-m5" stroke="#B86442" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="146,22.5 150.4,30.5 141.6,30.5" />
        </g>
      </svg>
    </div>
  );
};
