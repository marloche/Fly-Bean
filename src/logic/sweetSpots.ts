import type { Cabin, Rule } from './types';

export interface RuleContext {
  key: string | null;
  miles: number | null;
  cabin: Cabin;
}

export const isExpired = (rule: Rule, today: string) => rule.validUntil !== undefined && today > rule.validUntil;

/** Rules that fit this trip and haven't run out. */
export function matchRules(rules: Rule[], ctx: RuleContext, today: string): Rule[] {
  return rules.filter((r) => {
    if (isExpired(r, today)) return false;
    if (!r.cabins.includes(ctx.cabin)) return false;
    if (!r.routes.includes('*') && (ctx.key === null || !r.routes.includes(ctx.key))) return false;
    if (r.maxMiles !== undefined && (ctx.miles === null || ctx.miles > r.maxMiles)) return false;
    return true;
  });
}
