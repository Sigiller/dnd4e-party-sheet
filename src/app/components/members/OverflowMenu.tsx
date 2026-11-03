import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { OverflowButton, OverflowItem, OverflowPopover } from "./MemberCard.styles.js";
import { ICON_SIZE, type IconItem, tooltipAttributes } from "./iconRow.js";

interface OverflowMenuProps {
  items: IconItem[];
  /** Tooltip / accessible name of the "+N" button. */
  label: string;
}

interface PopoverPosition {
  top: number;
  left: number;
}

/** Gap between the button and the popover in px. */
const POPOVER_OFFSET = 4;
/** Minimum distance kept from the viewport edges in px. */
const VIEWPORT_MARGIN = 8;

/**
 * "+N" tile for the icons that did not fit in the row. The list opens in a portal on `document.body`
 * so neither the card nor the scrolling tab clips it; it closes on outside click, Escape, scroll or resize.
 */
export function OverflowMenu({ items, label }: OverflowMenuProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<PopoverPosition>({ top: 0, left: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Runs with the popover already in the DOM (hidden until positioned), so its height is known:
  // open below the button, or above it when the viewport has no room below.
  useLayoutEffect(() => {
    if (!open) return;
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const height = popoverRef.current?.offsetHeight ?? 0;
    const below = rect.bottom + POPOVER_OFFSET;
    const fitsBelow = below + height <= window.innerHeight - VIEWPORT_MARGIN;
    const top = fitsBelow ? below : Math.max(VIEWPORT_MARGIN, rect.top - POPOVER_OFFSET - height);
    setPosition({ top, left: rect.right });
  }, [open, items.length]);

  useEffect(() => {
    if (!open) return;
    const close = () => {
      setOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (buttonRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      close();
    };
    // Capture on window so Escape closes only the menu, before Foundry's keybinding closes the window.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      event.preventDefault();
      close();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  return (
    <>
      <OverflowButton
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        data-tooltip={label}
        onClick={() => {
          setOpen((current) => !current);
        }}
      >
        +{items.length}
      </OverflowButton>
      {open
        ? createPortal(
            <OverflowPopover
              ref={popoverRef}
              role="menu"
              className="dnd4e-party-sheet-overflow"
              style={{ top: position.top, left: position.left }}
            >
              {items.map((item) => (
                <OverflowItem key={item.key} role="menuitem" {...tooltipAttributes(item.name, item.tooltip)}>
                  <img src={item.img} alt="" width={ICON_SIZE} height={ICON_SIZE} />
                  <span>{item.name}</span>
                </OverflowItem>
              ))}
            </OverflowPopover>,
            document.body
          )
        : null}
    </>
  );
}
