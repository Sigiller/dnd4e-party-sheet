import { MODULE_ID } from "../../../constants.js";
import { formatMessage } from "../../../i18n.js";
import { EffectIcon } from "./EffectIcon.js";
import { OverflowMenu } from "./OverflowMenu.js";
import { IconRow } from "./MemberCard.styles.js";
import { type IconItem, splitOverflow } from "./iconRow.js";

interface MemberIconRowProps {
  items: IconItem[];
  /** Icon tiles that fit beside the name, from {@link maxIconSlots}. */
  slots: number;
}

/** Senses first, then active effects; whatever does not fit goes behind a "+N" dropdown. */
export function MemberIconRow({ items, slots }: MemberIconRowProps) {
  const { visible, hidden } = splitOverflow(items, slots);

  return (
    <IconRow>
      {visible.map((item) => (
        <EffectIcon key={item.key} src={item.img} name={item.name} tooltip={item.tooltip} />
      ))}
      {hidden.length > 0 ? (
        <OverflowMenu
          items={hidden}
          label={formatMessage(`${MODULE_ID}.sheet.members.moreIcons`, { count: hidden.length })}
        />
      ) : null}
    </IconRow>
  );
}
