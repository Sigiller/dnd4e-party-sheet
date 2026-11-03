import { createGlobalStyle } from "styled-components";
import { TOOLTIP_CLASS } from "../constants.js";

/** Foundry's #tooltip while it shows a member card tile (data-tooltip-class). */
export const TooltipStyles = createGlobalStyle`
  #tooltip.${TOOLTIP_CLASS} {
    max-width: 380px;
    text-align: left;
    line-height: 1.35;
  }

  #tooltip.${TOOLTIP_CLASS} .pst-effect-name {
    font-weight: 700;
  }

  #tooltip.${TOOLTIP_CLASS} .pst-effect-keywords,
  #tooltip.${TOOLTIP_CLASS} .pst-effect-disabled {
    font-weight: 400;
    opacity: 0.85;
  }

  #tooltip.${TOOLTIP_CLASS} .pst-effect-disabled {
    font-style: italic;
  }

  #tooltip.${TOOLTIP_CLASS} .pst-effect-meta {
    font-size: 0.92em;
    opacity: 0.85;
  }

  #tooltip.${TOOLTIP_CLASS} p {
    margin: 4px 0 0;
  }

  #tooltip.${TOOLTIP_CLASS} .pst-effect-changes {
    margin: 4px 0 0;
    padding-left: 1.1em;
    list-style: disc;
  }

  #tooltip.${TOOLTIP_CLASS} .pst-effect-changes li {
    margin: 0;
  }
`;
