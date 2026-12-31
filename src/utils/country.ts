/**
 *  country.ts
 *
 *  @copyright 2025 Digital Aid Seattle
 *
 */

export const UNITED_STATES = 'United States';

// Country answers that mean the United States, compared after
// trimming, lowercasing, and stripping periods. So "U.S.A." and
// "united states" both match.
const US_COUNTRY_VALUES = ['united states', 'united states of america', 'usa', 'us'];

export function isUnitedStates(country: string | undefined | null): boolean {
  return US_COUNTRY_VALUES.includes((country ?? '').trim().toLowerCase().replace(/\./g, ''));
}
