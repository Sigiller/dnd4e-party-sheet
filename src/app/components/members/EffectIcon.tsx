import { EffectIconImg } from "./MemberCard.styles.js";
import { ICON_SIZE } from "./iconRow.js";

interface EffectIconProps {
  src: string;
  name: string;
}

/** Standard icon tile with a Foundry tooltip; senses and active effects share it. */
export function EffectIcon({ src, name }: EffectIconProps) {
  return <EffectIconImg src={src} alt="" width={ICON_SIZE} height={ICON_SIZE} data-tooltip={name} />;
}
