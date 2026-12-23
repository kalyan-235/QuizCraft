const creatures = ["Cat", "Fox", "Bear", "Robot", "Alien", "Owl"];
const palettes = [
  { background: "#dbeafe", face: "#fbbf77", accent: "#754c3b" },
  { background: "#fce7f3", face: "#f9a8d4", accent: "#9d174d" },
  { background: "#dcfce7", face: "#86efac", accent: "#166534" },
  { background: "#ede9fe", face: "#c4b5fd", accent: "#5b21b6" }
];

export const avatarChoices = palettes.flatMap((palette, color) =>
  creatures.map((name, creature) => ({ id: color * creatures.length + creature, name: `${name} ${color + 1}`, palette, creature }))
);

export default function Avatar({ id = 0, className = "" }) {
  const choice = avatarChoices[id] || avatarChoices[0];
  const { background, face, accent } = choice.palette;
  const kind = choice.creature;
  return <svg className={`avatar ${className}`} viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="31" fill={background}/>
    {(kind === 0 || kind === 1) && <path d="M12 25 14 9 25 17 39 17 50 9 52 25" fill={face} stroke={accent} strokeWidth="2" strokeLinejoin="round"/>}
    {kind === 2 && <><circle cx="17" cy="19" r="8" fill={face} stroke={accent} strokeWidth="2"/><circle cx="47" cy="19" r="8" fill={face} stroke={accent} strokeWidth="2"/></>}
    {kind === 3 && <><path d="M32 13V7" stroke={accent} strokeWidth="3"/><circle cx="32" cy="6" r="3" fill={accent}/></>}
    {kind === 4 && <><path d="M23 17 18 9M41 17 46 9" stroke={accent} strokeWidth="3" strokeLinecap="round"/><circle cx="18" cy="8" r="3" fill={accent}/><circle cx="46" cy="8" r="3" fill={accent}/></>}
    {kind === 5 && <path d="M13 18 17 10 26 17M51 18 47 10 38 17" fill={face} stroke={accent} strokeWidth="2" strokeLinejoin="round"/>}
    {kind === 3
      ? <rect x="11" y="16" width="42" height="37" rx="10" fill={face} stroke={accent} strokeWidth="2"/>
      : <ellipse cx="32" cy="34" rx="21" ry="19" fill={face} stroke={accent} strokeWidth="2"/>}
    {kind === 5 && <><circle cx="24" cy="31" r="7" fill="#fff"/><circle cx="40" cy="31" r="7" fill="#fff"/></>}
    <circle cx="24" cy="31" r={kind === 4 ? 4 : 3} fill={accent}/>
    <circle cx="40" cy="31" r={kind === 4 ? 4 : 3} fill={accent}/>
    {kind === 5
      ? <path d="m29 39 3 4 3-4z" fill={accent}/>
      : <path d="M26 41 Q32 47 38 41" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round"/>}
    {kind === 1 && <path d="m29 36 3 3 3-3z" fill={accent}/>}
    {kind === 3 && <><circle cx="16" cy="36" r="2" fill={accent}/><circle cx="48" cy="36" r="2" fill={accent}/></>}
  </svg>;
}
