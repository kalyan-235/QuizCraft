// Illustrated SVG character gallery for the Kahoot-style avatar system.
// Every gradient id is derived from a per-render `uid` so that many avatars
// can be rendered side by side (Join gallery, podium, player chips) without
// SVG id collisions breaking the gradients.

export const CREATURE_ORDER = ["alien", "robot", "ghost", "cat", "dog", "monster", "unicorn", "owl", "fox", "bear", "frog", "dragon"];

export const CREATURE_LABELS = {
  alien: "Alien", robot: "Robot", ghost: "Ghost", cat: "Cat", dog: "Dog", monster: "Monster",
  unicorn: "Unicorn", owl: "Owl", fox: "Fox", bear: "Bear", frog: "Frog", dragon: "Dragon"
};

export const PALETTES = [
  { key: 1, bgLight: "#7c3aed", bgDark: "#3b0f7a", tint: "#f0abfc", detail: "#fbbf24", blush: "#fb7185" },
  { key: 2, bgLight: "#22d3ee", bgDark: "#0e7490", tint: "#a7f3d0", detail: "#f472b6", blush: "#f9a8d4" }
];

function Eyes({ left = 23, right = 41, cy = 30, r = 5, pupil = "#221436" }) {
  return <g>
    <ellipse cx={left} cy={cy} rx={r + 1.5} ry={r + 1.1} fill="#fff" />
    <ellipse cx={right} cy={cy} rx={r + 1.5} ry={r + 1.1} fill="#fff" />
    <circle cx={left} cy={cy + 0.5} r={r * 0.62} fill={pupil} />
    <circle cx={right} cy={cy + 0.5} r={r * 0.62} fill={pupil} />
    <circle cx={left - r * 0.3} cy={cy - r * 0.34} r={r * 0.22} fill="#fff" />
    <circle cx={right - r * 0.3} cy={cy - r * 0.34} r={r * 0.22} fill="#fff" />
  </g>;
}

function Blush({ palette, y = 42, left = 16, right = 48 }) {
  return <g>
    <ellipse cx={left} cy={y} rx="4" ry="2.4" fill={palette.blush} opacity=".75" />
    <ellipse cx={right} cy={y} rx="4" ry="2.4" fill={palette.blush} opacity=".75" />
  </g>;
}

function Smile({ d = "M26 41 Q32 46 38 41", stroke = "#221436", width = 2.4 }) {
  return <path d={d} fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" />;
}

function Alien({ uid, palette }) {
  return <g>
    <defs>
      <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#9af0ac" /><stop offset="100%" stopColor="#1f9d55" />
      </linearGradient>
    </defs>
    <path d="M28 15l-2.5-6" stroke={palette.detail} strokeWidth="2.5" strokeLinecap="round" />
    <path d="M36 15l2.5-6" stroke={palette.detail} strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="25" cy="8" r="2.6" fill={palette.detail} />
    <circle cx="39" cy="8" r="2.6" fill={palette.detail} />
    <path d="M32 13c12 0 18 7.5 18 17 0 11.5-8.5 18-18 18s-18-6.5-18-18c0-9.5 6-17 18-17z" fill={`url(#${uid}-skin)`} />
    <ellipse cx="32" cy="41" rx="12" ry="7" fill="#0d7a3f" opacity=".35" />
    <ellipse cx="25" cy="21" rx="6" ry="3.4" fill="#fff" opacity=".3" />
    <ellipse cx="23" cy="31" rx="6.6" ry="4" fill="#191227" transform="rotate(-16 23 31)" />
    <ellipse cx="41" cy="31" rx="6.6" ry="4" fill="#191227" transform="rotate(16 41 31)" />
    <circle cx="21" cy="30" r="1.3" fill="#fff" />
    <circle cx="39" cy="30" r="1.3" fill="#fff" />
    <Smile d="M27 44 Q32 48 37 44" stroke="#124d2b" />
  </g>;
}

function Robot({ uid, palette }) {
  return <g>
    <defs>
      <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#f1f5f9" /><stop offset="100%" stopColor="#8fa3bd" />
      </linearGradient>
    </defs>
    <path d="M32 17V9" stroke="#c7d2e4" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="32" cy="7.5" r="3" fill={palette.detail} />
    <rect x="9" y="27" width="6" height="12" rx="3" fill="#7d92ad" />
    <rect x="49" y="27" width="6" height="12" rx="3" fill="#7d92ad" />
    <rect x="12" y="17" width="40" height="34" rx="12" fill={`url(#${uid}-skin)`} stroke="#5c718c" strokeWidth="2" />
    <rect x="12" y="44" width="40" height="7" rx="3.5" fill="#5c718c" opacity=".3" />
    <ellipse cx="22" cy="22" rx="7" ry="3" fill="#fff" opacity=".45" />
    <Eyes left={23} right={41} cy={31} r={5} pupil="#1e293b" />
    <rect x="24" y="40" width="16" height="4" rx="2" fill="#3b4b63" />
    <circle cx="27" cy="42" r="1.1" fill={palette.detail} />
    <circle cx="32" cy="42" r="1.1" fill={palette.detail} />
    <circle cx="37" cy="42" r="1.1" fill={palette.detail} />
    <circle cx="17" cy="36" r="1.6" fill={palette.detail} />
    <circle cx="47" cy="36" r="1.6" fill={palette.detail} />
  </g>;
}

function Ghost({ uid, palette }) {
  return <g>
    <defs>
      <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffffff" /><stop offset="100%" stopColor="#c7d2fe" />
      </linearGradient>
    </defs>
    <ellipse cx="32" cy="13" rx="9" ry="3.4" fill={palette.detail} opacity=".55" />
    <path d="M32 12c12 0 19 8 19 19v19l-4.8-4-4.7 4-4.8-4-4.7 4-4.8-4-4.7 4L13 50V31c0-11 7-19 19-19z" fill={`url(#${uid}-skin)`} />
    <path d="M20 46c0 4 2 6 5 6" stroke="#aab4e8" strokeWidth="0" fill="none" />
    <ellipse cx="32" cy="46" rx="10" ry="5" fill="#a5b4fc" opacity=".4" />
    <ellipse cx="24" cy="20" rx="6" ry="3.2" fill="#fff" opacity=".5" />
    <Eyes left={24} right={40} cy={30} r={5} pupil="#312e81" />
    <ellipse cx="32" cy="41" rx="3.4" ry="4.2" fill="#312e81" />
    <Blush palette={palette} y={37} left={18} right={46} />
  </g>;
}

function Cat({ uid, palette }) {
  return <g>
    <defs>
      <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fbd38d" /><stop offset="100%" stopColor="#d9862e" />
      </linearGradient>
    </defs>
    <path d="M14 24 15 9 27 16z" fill={`url(#${uid}-skin)`} stroke="#a95f14" strokeWidth="2" strokeLinejoin="round" />
    <path d="M50 24 49 9 37 16z" fill={`url(#${uid}-skin)`} stroke="#a95f14" strokeWidth="2" strokeLinejoin="round" />
    <path d="M17 20 18 13 23 16z" fill={palette.blush} />
    <path d="M47 20 46 13 41 16z" fill={palette.blush} />
    <ellipse cx="32" cy="34" rx="20" ry="18" fill={`url(#${uid}-skin)`} stroke="#a95f14" strokeWidth="2" />
    <ellipse cx="32" cy="44" rx="13" ry="8" fill="#fff6e8" />
    <path d="M28 20q4 3 8 0M26 15q4 3 8 0" stroke="#a95f14" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    <ellipse cx="32" cy="40" rx="3.4" ry="2.6" fill="#7c3a0c" />
    <path d="M32 42v2.5m0 0-2.6 2m2.6-2 2.6 2" stroke="#7c3a0c" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    <Eyes left={23} right={41} cy={32} r={5} pupil="#3d2210" />
    <Blush palette={palette} y={41} left={16} right={48} />
    <path d="M12 36h7M12 41h7M45 36h7M45 41h7" stroke="#a95f14" strokeWidth="1.3" strokeLinecap="round" />
  </g>;
}

function Dog({ uid, palette }) {
  return <g>
    <defs>
      <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#f6c99f" /><stop offset="100%" stopColor="#c98a52" />
      </linearGradient>
    </defs>
    <ellipse cx="14" cy="31" rx="6.5" ry="12" fill="#8a5a30" transform="rotate(-14 14 31)" />
    <ellipse cx="50" cy="31" rx="6.5" ry="12" fill="#8a5a30" transform="rotate(14 50 31)" />
    <ellipse cx="32" cy="33" rx="19" ry="18" fill={`url(#${uid}-skin)`} stroke="#8a5a30" strokeWidth="2" />
    <ellipse cx="32" cy="44" rx="13" ry="9" fill="#fff3e2" />
    <ellipse cx="32" cy="40" rx="4" ry="3" fill="#3d2412" />
    <Smile d="M27 45 Q32 49 37 45" stroke="#3d2412" width={2.2} />
    <path d="M32 47q0 4 4 4" stroke={palette.blush} strokeWidth="3" fill="none" strokeLinecap="round" />
    <ellipse cx="32" cy="45" rx="8" ry="3.2" fill="#f4c4b0" opacity=".6" />
    <Eyes left={23} right={41} cy={31} r={5} pupil="#3d2412" />
    <ellipse cx="25" cy="21" rx="6" ry="3" fill="#fff" opacity=".35" />
    <Blush palette={palette} y={40} left={17} right={47} />
  </g>;
}

function Monster({ uid, palette }) {
  return <g>
    <defs>
      <radialGradient id={`${uid}-skin`} cx="35%" cy="30%" r="75%">
        <stop offset="0%" stopColor="#7ee787" /><stop offset="100%" stopColor="#166534" />
      </radialGradient>
    </defs>
    <path d="M17 18 15 7l9 7z" fill={palette.detail} stroke="#9a6700" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M47 18 49 7l-9 7z" fill={palette.detail} stroke="#9a6700" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M32 14c12 0 19 8 19 20s-8 17-19 17-19-5-19-17 7-20 19-20z" fill={`url(#${uid}-skin)`} stroke="#14532d" strokeWidth="2" />
    <path d="M15 26l-4 3 4 3 4-3zM49 26l4 3-4 3-4-3z" fill="#14532d" opacity=".5" />
    <ellipse cx="32" cy="46" rx="11" ry="5" fill="#052e16" opacity=".4" />
    <ellipse cx="25" cy="22" rx="7" ry="3.4" fill="#fff" opacity=".3" />
    <Eyes left={23} right={41} cy={31} r={6} pupil="#0b2e13" />
    <path d="M24 42h16l-2 4-3-3-3 3-3-3-3 3z" fill="#fff" stroke="#0b2e13" strokeWidth="1" strokeLinejoin="round" />
    <Blush palette={palette} y={39} left={15} right={49} />
  </g>;
}

function Unicorn({ uid, palette }) {
  return <g>
    <defs>
      <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fdf2ff" /><stop offset="100%" stopColor="#e3c6f5" />
      </linearGradient>
      <linearGradient id={`${uid}-horn`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fde68a" /><stop offset="100%" stopColor={palette.detail} />
      </linearGradient>
    </defs>
    <path d="M32 4l4 12h-8z" fill={`url(#${uid}-horn)`} stroke="#b45309" strokeWidth="1" strokeLinejoin="round" />
    <path d="M30 8l4 3M29 11l4 3" stroke="#fff" strokeWidth="1" opacity=".8" />
    <path d="M40 22c8-4 12-1 11 5s-8 8-13 5z" fill={palette.tint} stroke="#b06fd6" strokeWidth="1.5" />
    <path d="M24 21c-6-4-8-1-7 3s6 6 10 3z" fill={palette.tint} opacity=".8" />
    <ellipse cx="32" cy="36" rx="18" ry="16" fill={`url(#${uid}-skin)`} stroke="#b06fd6" strokeWidth="2" />
    <ellipse cx="32" cy="46" rx="11" ry="7" fill="#fff" />
    <ellipse cx="32" cy="32" rx="2.6" ry="2" fill="#8b5cf6" />
    <path d="M20 24c2-6 7-8 12-6" stroke={palette.tint} strokeWidth="4" fill="none" strokeLinecap="round" opacity=".9" />
    <Eyes left={24} right={40} cy={33} r={4.6} pupil="#6d21a8" />
    <Smile d="M28 44 Q32 47.5 36 44" stroke="#6d21a8" width={2} />
    <path d="M13 30l5 1-4 2z" fill={palette.tint} />
  </g>;
}

function Owl({ uid, palette }) {
  return <g>
    <defs>
      <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#d9a066" /><stop offset="100%" stopColor="#8a4b1c" />
      </linearGradient>
    </defs>
    <path d="M16 20 14 9l10 7z" fill={`url(#${uid}-skin)`} stroke="#5f3312" strokeWidth="2" strokeLinejoin="round" />
    <path d="M48 20 50 9l-10 7z" fill={`url(#${uid}-skin)`} stroke="#5f3312" strokeWidth="2" strokeLinejoin="round" />
    <ellipse cx="32" cy="36" rx="20" ry="19" fill={`url(#${uid}-skin)`} stroke="#5f3312" strokeWidth="2" />
    <ellipse cx="32" cy="42" rx="12" ry="10" fill="#f7e7cd" />
    <path d="M22 44q-3-2-2-6M42 44q3-2 2-6" stroke="#c99a63" strokeWidth="1.6" fill="none" />
    <circle cx="23" cy="31" r="8" fill="#fff" stroke="#5f3312" strokeWidth="1.5" />
    <circle cx="41" cy="31" r="8" fill="#fff" stroke="#5f3312" strokeWidth="1.5" />
    <circle cx="23" cy="31" r="3.6" fill="#3b2210" />
    <circle cx="41" cy="31" r="3.6" fill="#3b2210" />
    <circle cx="22" cy="30" r="1.1" fill="#fff" />
    <circle cx="40" cy="30" r="1.1" fill="#fff" />
    <path d="M32 34l4 5h-8z" fill={palette.detail} stroke="#9a6700" strokeWidth="1" strokeLinejoin="round" />
    <Blush palette={palette} y={44} left={19} right={45} />
  </g>;
}

function Fox({ uid, palette }) {
  return <g>
    <defs>
      <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fb923c" /><stop offset="100%" stopColor="#c2410c" />
      </linearGradient>
    </defs>
    <path d="M14 26 13 8l12 11z" fill={`url(#${uid}-skin)`} stroke="#7c2d12" strokeWidth="2" strokeLinejoin="round" />
    <path d="M50 26 51 8l-12 11z" fill={`url(#${uid}-skin)`} stroke="#7c2d12" strokeWidth="2" strokeLinejoin="round" />
    <path d="M15 20l-1-7 7 6z" fill="#431407" />
    <path d="M49 20l1-7-7 6z" fill="#431407" />
    <path d="M32 15c11 0 18 8 18 18s-8 15-18 15-18-5-18-15 7-18 18-18z" fill={`url(#${uid}-skin)`} stroke="#7c2d12" strokeWidth="2" />
    <path d="M32 34c8 0 12 4 12 8s-5 6-12 6-12-2-12-6 4-8 12-8z" fill="#fff7ed" />
    <ellipse cx="32" cy="41" rx="3.6" ry="2.6" fill="#3f1a08" />
    <Eyes left={24} right={40} cy={30} r={5} pupil="#431407" />
    <ellipse cx="25" cy="21" rx="6" ry="3" fill="#fff" opacity=".35" />
    <Blush palette={palette} y={42} left={17} right={47} />
  </g>;
}

function Bear({ uid, palette }) {
  return <g>
    <defs>
      <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#c98a5f" /><stop offset="100%" stopColor="#7c4a24" />
      </linearGradient>
    </defs>
    <circle cx="16" cy="19" r="8" fill="#7c4a24" stroke="#5b3116" strokeWidth="2" />
    <circle cx="48" cy="19" r="8" fill="#7c4a24" stroke="#5b3116" strokeWidth="2" />
    <circle cx="16" cy="19" r="4" fill={palette.blush} />
    <circle cx="48" cy="19" r="4" fill={palette.blush} />
    <ellipse cx="32" cy="35" rx="19" ry="18" fill={`url(#${uid}-skin)`} stroke="#5b3116" strokeWidth="2" />
    <ellipse cx="32" cy="43" rx="11" ry="8" fill="#f7e3cd" />
    <ellipse cx="32" cy="39" rx="3.6" ry="2.8" fill="#3f2410" />
    <Smile d="M27 44 Q32 48.5 37 44" stroke="#3f2410" width={2.2} />
    <Eyes left={23} right={41} cy={31} r={4.8} pupil="#3f2410" />
    <ellipse cx="24" cy="22" rx="6" ry="3" fill="#fff" opacity=".3" />
    <Blush palette={palette} y={42} left={17} right={47} />
  </g>;
}

function Frog({ uid, palette }) {
  return <g>
    <defs>
      <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#86efac" /><stop offset="100%" stopColor="#15803d" />
      </linearGradient>
    </defs>
    <circle cx="21" cy="18" r="8" fill={`url(#${uid}-skin)`} stroke="#14532d" strokeWidth="2" />
    <circle cx="43" cy="18" r="8" fill={`url(#${uid}-skin)`} stroke="#14532d" strokeWidth="2" />
    <ellipse cx="32" cy="38" rx="21" ry="16" fill={`url(#${uid}-skin)`} stroke="#14532d" strokeWidth="2" />
    <ellipse cx="32" cy="48" rx="12" ry="6" fill="#d9f99d" opacity=".9" />
    <circle cx="21" cy="18" r="5.4" fill="#fff" />
    <circle cx="43" cy="18" r="5.4" fill="#fff" />
    <circle cx="21" cy="18.6" r="3.2" fill="#14532d" />
    <circle cx="43" cy="18.6" r="3.2" fill="#14532d" />
    <circle cx="20" cy="17.4" r="1.1" fill="#fff" />
    <circle cx="42" cy="17.4" r="1.1" fill="#fff" />
    <path d="M20 42q12 9 24 0" stroke="#14532d" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    <circle cx="26" cy="44" r="1.2" fill="#14532d" />
    <circle cx="38" cy="44" r="1.2" fill="#14532d" />
    <Blush palette={palette} y={38} left={14} right={50} />
  </g>;
}

function Dragon({ uid, palette }) {
  return <g>
    <defs>
      <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#6ee7b7" /><stop offset="100%" stopColor="#0f766e" />
      </linearGradient>
      <linearGradient id={`${uid}-wing`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={palette.tint} stopOpacity=".9" /><stop offset="100%" stopColor={palette.detail} stopOpacity=".9" />
      </linearGradient>
    </defs>
    <path d="M11 34 3 26l9-1z" fill={`url(#${uid}-wing)`} stroke="#0f766e" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M53 34l8-8-9-1z" fill={`url(#${uid}-wing)`} stroke="#0f766e" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M22 16l-3-8 7 5z" fill={palette.detail} stroke="#9a6700" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M42 16l3-8-7 5z" fill={palette.detail} stroke="#9a6700" strokeWidth="1.2" strokeLinejoin="round" />
    <ellipse cx="32" cy="35" rx="19" ry="18" fill={`url(#${uid}-skin)`} stroke="#115e59" strokeWidth="2" />
    <path d="M32 17l3 5h-6zM25 18l2 4h-5zM39 18l-2 4h5z" fill={palette.detail} opacity=".85" />
    <ellipse cx="32" cy="45" rx="12" ry="8" fill="#cffafe" opacity=".9" />
    <ellipse cx="28" cy="42" rx="1.6" ry="1.2" fill="#115e59" />
    <ellipse cx="36" cy="42" rx="1.6" ry="1.2" fill="#115e59" />
    <Smile d="M26 47 Q32 51.5 38 47" stroke="#115e59" width={2.2} />
    <Eyes left={23} right={41} cy={31} r={5} pupil="#134e4a" />
    <ellipse cx="25" cy="22" rx="6" ry="3" fill="#fff" opacity=".3" />
  </g>;
}

export const CHARACTERS = {
  alien: Alien, robot: Robot, ghost: Ghost, cat: Cat, dog: Dog, monster: Monster,
  unicorn: Unicorn, owl: Owl, fox: Fox, bear: Bear, frog: Frog, dragon: Dragon
};
