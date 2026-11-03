import { EffectIconImg } from "./MemberCard.styles.js";
import { ICON_SIZE, tooltipAttributes } from "./iconRow.js";

interface EffectIconProps {
  src: string;
  name: string;
  /** Tooltip HTML; without it the name is the tooltip. */
  tooltip?: string;
}

/** Standard icon tile with a Foundry tooltip; senses and active effects share it. */
export function EffectIcon({ src, name, tooltip }: EffectIconProps) {
  return (
    <EffectIconImg src={src} alt="" width={ICON_SIZE} height={ICON_SIZE} {...tooltipAttributes(name, tooltip)} />
  );
}
