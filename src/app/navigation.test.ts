import { describe, expect, it } from 'vitest';
import { accountLoginHref } from './navigation';

describe('accountLoginHref', () => {
  it('preserves the current internal route, query and hash', () => {
    expect(accountLoginHref('/wishes', '?game=hsr', '#banner')).toBe(
      '/account?next=%2Fwishes%3Fgame%3Dhsr%23banner',
    );
  });

  it('supports the home page as a return target', () => {
    expect(accountLoginHref('/')).toBe('/account?next=%2F');
  });

  it('does not nest return targets on account routes', () => {
    expect(accountLoginHref('/account', '?next=%2Fwishes')).toBe('/account');
    expect(accountLoginHref('/account/recovery/reset', '?token=secret')).toBe('/account');
  });
});
