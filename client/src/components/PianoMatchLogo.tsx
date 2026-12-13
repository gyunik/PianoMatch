import React from 'react';

interface PianoMatchLogoProps {
  className?: string;
}

export const PianoMatchLogo: React.FC<PianoMatchLogoProps> = ({
  className = 'w-11 h-11 sm:w-12 sm:h-12',
}) => {
  return (
    <div
      className={`relative shrink-0 select-none ${className}`}
      aria-label="PianoMatch"
    >
      <style>{`
        @keyframes pmLogoKey1 {
          0%, 4% { transform: translateY(0); filter: brightness(1); }
          10%, 24% { transform: translateY(2.2px); filter: drop-shadow(0 0 4px #38BDF8); }
          32%, 100% { transform: translateY(0); filter: brightness(1); }
        }
        @keyframes pmLogoKey2 {
          0%, 34% { transform: translateY(0); filter: brightness(1); }
          40%, 54% { transform: translateY(2.2px); filter: drop-shadow(0 0 4px #FACC15); }
          62%, 100% { transform: translateY(0); filter: brightness(1); }
        }
        @keyframes pmLogoKey3 {
          0%, 64% { transform: translateY(0); filter: brightness(1); }
          70%, 84% { transform: translateY(2.2px); filter: drop-shadow(0 0 4px #FB7144); }
          92%, 100% { transform: translateY(0); filter: brightness(1); }
        }
        @keyframes pmLogoKeyGlow1 {
          0%, 4%, 32%, 100% { opacity: 0; }
          10%, 24% { opacity: 0.72; }
        }
        @keyframes pmLogoKeyGlow2 {
          0%, 34%, 62%, 100% { opacity: 0; }
          40%, 54% { opacity: 0.72; }
        }
        @keyframes pmLogoKeyGlow3 {
          0%, 64%, 92%, 100% { opacity: 0; }
          70%, 84% { opacity: 0.72; }
        }
        @keyframes pmLogoNote1 {
          0%, 4%, 32%, 100% { transform: translateY(0) scale(1); opacity: 0.92; }
          10%, 24% { transform: translateY(-2px) scale(1.08); opacity: 1; }
        }
        @keyframes pmLogoNote2 {
          0%, 34%, 62%, 100% { transform: translateY(0) scale(1); opacity: 0.92; }
          40%, 54% { transform: translateY(-2px) scale(1.08); opacity: 1; }
        }
        @keyframes pmLogoNote3 {
          0%, 64%, 92%, 100% { transform: translateY(0) scale(1); opacity: 0.92; }
          70%, 84% { transform: translateY(-2px) scale(1.08); opacity: 1; }
        }
        @keyframes pmLogoWave {
          0%, 100% { opacity: 0.65; }
          17%, 47%, 77% { opacity: 1; }
        }
        .pm-key-1 { animation: pmLogoKey1 2.8s ease-in-out infinite; }
        .pm-key-2 { animation: pmLogoKey2 2.8s ease-in-out infinite; }
        .pm-key-3 { animation: pmLogoKey3 2.8s ease-in-out infinite; }
        .pm-glow-1 { animation: pmLogoKeyGlow1 2.8s ease-in-out infinite; }
        .pm-glow-2 { animation: pmLogoKeyGlow2 2.8s ease-in-out infinite; }
        .pm-glow-3 { animation: pmLogoKeyGlow3 2.8s ease-in-out infinite; }
        .pm-note-1 { transform-box: fill-box; transform-origin: center; animation: pmLogoNote1 2.8s ease-in-out infinite; }
        .pm-note-2 { transform-box: fill-box; transform-origin: center; animation: pmLogoNote2 2.8s ease-in-out infinite; }
        .pm-note-3 { transform-box: fill-box; transform-origin: center; animation: pmLogoNote3 2.8s ease-in-out infinite; }
        .pm-wave { animation: pmLogoWave 2.8s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .pm-key-1, .pm-key-2, .pm-key-3,
          .pm-glow-1, .pm-glow-2, .pm-glow-3,
          .pm-note-1, .pm-note-2, .pm-note-3,
          .pm-wave {
            animation: none !important;
          }
        }
      `}</style>

      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 128 128"
        className="w-full h-full rounded-2xl shadow-[0_0_22px_rgba(110,235,0,0.35)]"
      >
        <defs>
          <radialGradient id="pml-bg" cx="50%" cy="35%" r="75%">
            <stop offset="0%" stopColor="#11301D" />
            <stop offset="65%" stopColor="#091910" />
            <stop offset="100%" stopColor="#06100A" />
          </radialGradient>
          <linearGradient id="pml-wave" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="50%" stopColor="#4ADE80" />
            <stop offset="100%" stopColor="#22C55E" />
          </linearGradient>
          <linearGradient id="pml-key-white" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="82%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
          <linearGradient id="pml-key-black" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="50%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#020617" />
          </linearGradient>
          <clipPath id="pml-clip">
            <rect x="6" y="6" width="116" height="116" rx="26" />
          </clipPath>
        </defs>

        <rect
          x="5"
          y="5"
          width="118"
          height="118"
          rx="27"
          fill="url(#pml-bg)"
          stroke="#6EEB00"
          strokeWidth="4"
        />

        <g clipPath="url(#pml-clip)">
          {/* 5 Staff lines */}
          <g stroke="rgba(255,255,255,0.22)" strokeWidth="1.2">
            <line x1="14" y1="27" x2="114" y2="27" />
            <line x1="14" y1="33" x2="114" y2="33" />
            <line x1="14" y1="39" x2="114" y2="39" />
            <line x1="14" y1="45" x2="114" y2="45" />
            <line x1="14" y1="51" x2="114" y2="51" />
          </g>

          {/* Treble clef */}
          <g
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M27 42 C 33 38, 35 47, 28 49 C 21 50, 20 38, 28 31 C 33 26, 32 17, 28 17 C 24 17, 26 27, 27 52 C 28 59, 23 60, 22 56" />
          </g>
          <circle cx="22.2" cy="55.6" r="2.1" fill="#E2E8F0" />

          {/* 3 Musical Notes */}
          <g className="pm-note-1" fill="#38BDF8" stroke="#BAE6FD" strokeWidth="1.1">
            <ellipse cx="47" cy="49" rx="5.5" ry="4" transform="rotate(-18 47 49)" />
            <rect x="50.6" y="29" width="2.4" height="20" rx="1.2" />
            <path d="M52.2 29 C 59 32, 60 39, 55.5 43 C 57.5 38, 55.5 34.5, 52.2 33.5 Z" />
          </g>

          <g className="pm-note-2" fill="#FACC15" stroke="#FEF08A" strokeWidth="1.1">
            <ellipse cx="69" cy="44" rx="5.5" ry="4" transform="rotate(-18 69 44)" />
            <rect x="72.6" y="23" width="2.4" height="21" rx="1.2" />
          </g>

          <g className="pm-note-3" stroke="#FB7144" strokeWidth="2.4" fill="none">
            <ellipse cx="91" cy="39" rx="5.4" ry="3.8" transform="rotate(-18 91 39)" />
            <line x1="95.4" y1="38" x2="95.4" y2="19" strokeLinecap="round" />
          </g>

          {/* Sound waves */}
          <g className="pm-wave">
            <path
              d="M14 63 Q 30 70, 46 62 T 78 60 T 114 63"
              fill="none"
              stroke="url(#pml-wave)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M14 66 Q 34 59, 54 66 T 94 64 T 114 61"
              fill="none"
              stroke="rgba(56, 189, 248, 0.45)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>

          {/* 3D Perspective Piano Keyboard */}
          <g transform="translate(10, 74)">
            <polygon points="8,0 100,0 108,44 0,44" fill="#0F172A" />

            {/* White keys (keys 2, 4, 6 animate in sequence) */}
            <polygon points="9,2 21,2 17,37 3,37" fill="url(#pml-key-white)" stroke="#94A3B8" strokeWidth="0.8" />

            <g className="pm-key-1">
              <polygon points="22,2 34,2 32,37 18,37" fill="url(#pml-key-white)" stroke="#94A3B8" strokeWidth="0.8" />
              <polygon className="pm-glow-1" points="22,2 34,2 32,37 18,37" fill="#38BDF8" />
            </g>

            <polygon points="35,2 47,2 46,37 33,37" fill="url(#pml-key-white)" stroke="#94A3B8" strokeWidth="0.8" />

            <g className="pm-key-2">
              <polygon points="48,2 60,2 61,37 47,37" fill="url(#pml-key-white)" stroke="#94A3B8" strokeWidth="0.8" />
              <polygon className="pm-glow-2" points="48,2 60,2 61,37 47,37" fill="#FACC15" />
            </g>

            <polygon points="61,2 73,2 76,37 62,37" fill="url(#pml-key-white)" stroke="#94A3B8" strokeWidth="0.8" />

            <g className="pm-key-3">
              <polygon points="74,2 86,2 91,37 77,37" fill="url(#pml-key-white)" stroke="#94A3B8" strokeWidth="0.8" />
              <polygon className="pm-glow-3" points="74,2 86,2 91,37 77,37" fill="#FB7144" />
            </g>

            <polygon points="87,2 99,2 105,37 92,37" fill="url(#pml-key-white)" stroke="#94A3B8" strokeWidth="0.8" />

            {/* Front lip */}
            <rect x="3" y="37" width="102" height="5" rx="1.8" fill="#CBD5E1" />

            {/* 5 black keys */}
            <polygon points="17,2 24,2 23,21 16,21" fill="url(#pml-key-black)" />
            <polygon points="30,2 37,2 37,21 29,21" fill="url(#pml-key-black)" />
            <polygon points="56,2 63,2 64,21 57,21" fill="url(#pml-key-black)" />
            <polygon points="69,2 76,2 78,21 71,21" fill="url(#pml-key-black)" />
            <polygon points="82,2 89,2 92,21 85,21" fill="url(#pml-key-black)" />
          </g>
        </g>
      </svg>
    </div>
  );
};
