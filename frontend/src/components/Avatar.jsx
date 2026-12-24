import { CHARACTERS, CREATURE_LABELS, CREATURE_ORDER, PALETTES } from "./avatars";

// Instance counter: guarantees unique gradient ids even when the same avatar
// (same choice id) is rendered several times on one page.
let instance = 0;

export const avatarChoices = PALETTES.flatMap((palette, variant) =>
  CREATURE_ORDER.map((creature, index) => ({
    id: variant * CREATURE_ORDER.length + index,
    name: `${CREATURE_LABELS[creature]} ${variant + 1}`,
    palette,
    creature
  }))
);

export default function Avatar({ id = 0, className = "" }) {
  const choice = avatarChoices[id] || avatarChoices[0];
  const palette = choice.palette;
  const uid = `kav${choice.id}-${++instance}`;
  const Character = CHARACTERS[choice.creature] || CHARACTERS.alien;
  return <svg className={`avatar ${className}`} viewBox="0 0 64 64" aria-hidden="true">
    <defs>
      <radialGradient id={`${uid}-bg`} cx="35%" cy="28%" r="80%">
        <stop offset="0%" stopColor={palette.bgLight} />
        <stop offset="100%" stopColor={palette.bgDark} />
      </radialGradient>
    </defs>
    <circle cx="32" cy="32" r="31" fill={`url(#${uid}-bg)`} />
    <Character uid={uid} palette={palette} />
    <circle cx="32" cy="32" r="31" fill={palette.tint} opacity=".12" />
    <ellipse cx="24" cy="17" rx="10" ry="5" fill="#fff" opacity=".18" />
    <circle cx="32" cy="32" r="30.5" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="1" />
  </svg>;
}
