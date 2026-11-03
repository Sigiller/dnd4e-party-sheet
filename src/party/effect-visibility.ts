/**
 * Which active effects stay off the member card icon row.
 *
 * dnd4e race and class items carry a built-in effect holding the character's base numbers (hit points,
 * surges, defence and skill bonuses); the compendia name it "<Race> Race Stats" / "<Class> Class Stats".
 * Those are character-build data, not something happening to the character, so the row leaves them out.
 * The name is the only reliable marker: the items themselves are plain `feature` items of type race or
 * class, and a race item can also carry real features (the Eladrin item holds "Eladrin Will" beside its stats).
 */
export const HIDDEN_EFFECT_NAME = /\b(?:race|class) stats\b/i;

export function isHiddenEffectName(name: string): boolean {
  return HIDDEN_EFFECT_NAME.test(name);
}
