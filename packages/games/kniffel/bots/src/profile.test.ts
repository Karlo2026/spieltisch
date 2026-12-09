import { describe, expect, it } from 'vitest';
import { botFromProfile, parseProfile } from './profile.ts';
import { decide, PARAMS, rolled, score } from './test-support.ts';

const valid = {
  id: 'basis',
  name: 'Basis',
  type: 'rule',
  mistakeRate: 0,
  rule: PARAMS,
};

describe('Profile', () => {
  it('werden gelesen und ergeben einen Bot', () => {
    const profile = parseProfile(valid);
    expect(profile.rating).toBeNull();
    expect(decide(botFromProfile(profile), rolled([4, 4, 4, 4, 4]))).toEqual(score('kniffel'));
  });

  it.each([
    [{ ...valid, id: '' }, 'profile.id'],
    [{ ...valid, type: 'magie' }, 'profile.type'],
    [{ ...valid, mistakeRate: 2 }, 'profile.mistakeRate'],
    [{ ...valid, rule: null }, 'profile.rule'],
    [{ ...valid, rule: { ...PARAMS, bonusWeight: 'viel' } }, 'profile.rule.bonusWeight'],
    [{ ...valid, rule: { ...PARAMS, strikeOrder: [] } }, 'profile.rule.strikeOrder'],
    [
      { ...valid, rule: { ...PARAMS, strikeOrder: [...PARAMS.strikeOrder.slice(1), 'chance'] } },
      'profile.rule.strikeOrder[12]',
    ],
  ])('nennen bei Fehlern den Pfad (%#)', (data, path) => {
    expect(() => parseProfile(data)).toThrow(path);
  });
});
