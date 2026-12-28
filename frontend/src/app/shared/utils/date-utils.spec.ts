import { daysBetween, toIsoDate } from './date-utils';

describe('date utils', () => {
  it('formats a local calendar day as yyyy-MM-dd', () => {
    expect(toIsoDate(new Date(2027, 1, 5))).toBe('2027-02-05');
  });

  it('counts whole days between local calendar dates', () => {
    expect(daysBetween(new Date(2027, 1, 1), new Date(2027, 1, 15))).toBe(14);
  });

  it('allows back-to-back dates to have zero gap', () => {
    const checkout = new Date(2027, 1, 15);

    expect(daysBetween(checkout, checkout)).toBe(0);
  });
});
