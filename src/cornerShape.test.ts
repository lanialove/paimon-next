import { describe, expect, it } from 'vitest';

const cssModules = import.meta.glob('./**/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const SCALED_TOKEN_RE = /--(?:radius-(?:sm|md|lg)|popover-radius|popover-item-radius|card-radius|art-radius)\b/;
const DISALLOWED_LENGTH_RE = /\b\d+(?:\.\d+)?(?:px|rem|em|%)\b/;
const UNSCALED_TOKEN_RE = /--(?:radius-xs|radius-pill)\b/;
const RADIUS_PROP_RE = /^border(?:-(?:top|bottom)-(?:left|right)|-(?:start|end)-(?:start|end))?-radius$/;

const EXCEPTIONS = new Set<string>([
  // calendar.css overrides .calendar-bar radius inside @supports (corner-shape: squircle); corner-shape is set on .calendar-bar above
  './pages/calendar.css | .calendar-bar',
]);

function stripComments(css: string) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function parseDeclarations(body: string): Array<{ prop: string; value: string }> {
  const declarations: Array<{ prop: string; value: string }> = [];
  for (const part of body.split(';')) {
    const colon = part.indexOf(':');
    if (colon === -1) continue;
    const prop = part.slice(0, colon).trim().toLowerCase();
    const value = part.slice(colon + 1).trim();
    if (prop && value) declarations.push({ prop, value });
  }
  return declarations;
}

function isAllowedSquircleRadiusValue(value: string) {
  const withoutScaledVars = value.replace(/var\(--(?:radius-(?:sm|md|lg)|popover-radius|popover-item-radius|card-radius|art-radius)(?:,[^)]+)?\)/g, '');
  if (UNSCALED_TOKEN_RE.test(withoutScaledVars)) return false;
  if (DISALLOWED_LENGTH_RE.test(withoutScaledVars)) return false;
  return SCALED_TOKEN_RE.test(value) || /^(?:0|inherit|unset)$/.test(value.trim());
}

describe('corner-shape squircle and scaled radius invariant', () => {
  it('keeps scaled radius tokens paired with corner-shape: squircle', () => {
    const violations: string[] = [];
    const blockRe = /([^{}]+)\{([^{}]*)\}/g;
    for (const [file, raw] of Object.entries(cssModules)) {
      const cleaned = stripComments(raw);
      for (const match of cleaned.matchAll(blockRe)) {
        const selector = match[1].trim().replace(/\s+/g, ' ');
        if (!selector || selector === ':root' || selector.startsWith('@')) continue;

        const key = `${file} | ${selector}`;
        if (EXCEPTIONS.has(key)) continue;

        const decls = parseDeclarations(match[2]);
        const cornerShape = decls.filter(d => d.prop === 'corner-shape').at(-1)?.value.toLowerCase();
        const radiusDecls = decls.filter(d => RADIUS_PROP_RE.test(d.prop));
        if (radiusDecls.length === 0) continue;

        if (cornerShape === 'squircle') {
          for (const { prop, value } of radiusDecls) {
            if (!isAllowedSquircleRadiusValue(value)) {
              violations.push(`${key} | ${prop}: ${value} (R1: squircle must use scaled token, 0, or inherit)`);
            }
          }
        }

        for (const { prop, value } of radiusDecls) {
          if (SCALED_TOKEN_RE.test(value) && cornerShape !== 'squircle' && cornerShape !== 'inherit') {
            violations.push(`${key} | ${prop}: ${value} (R2: scaled token requires corner-shape: squircle)`);
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
