import { describe, expect, it } from 'vitest';
import {
  getPassengerAgeLabel,
  getUnitVisualTheme,
  isAdjacentFemaleUnitBlocked,
  isChairCarUnit,
  isSeniorEligible,
  isUnitAvailable,
} from './inventoryUnits';

describe('live inventory selection rules', () => {
  it('allows only units the inventory API reports as available', () => {
    expect(isUnitAvailable({ status: 'AVAILABLE' })).toBe(true);
    expect(isUnitAvailable({ status: 'LOCKED' })).toBe(false);
    expect(isUnitAvailable({ status: 'BOOKED' })).toBe(false);
  });

  it('blocks male bus adjacency to an occupied female unit unless family override is enabled', () => {
    const adjacentFemale = { unitLabel: 'L2', status: 'LOCKED', occupantGender: 'FEMALE' };
    const selected = { unitLabel: 'L1', adjacentUnitLabel: 'L2' };

    expect(isAdjacentFemaleUnitBlocked(selected, [selected, adjacentFemale], 'MALE', false)).toBe(true);
    expect(isAdjacentFemaleUnitBlocked(selected, [selected, adjacentFemale], 'MALE', true)).toBe(false);
    expect(isAdjacentFemaleUnitBlocked(selected, [selected, adjacentFemale], 'FEMALE', false)).toBe(false);
  });

  it('recognizes chair-car units and labels senior and child ages', () => {
    expect(isChairCarUnit({ coachClass: 'CC' })).toBe(true);
    expect(isChairCarUnit({ coachClass: '3A', seatType: 'LOWER_BERTH' })).toBe(false);
    expect(getPassengerAgeLabel(7)).toBe('Child (under 12)');
    expect(getPassengerAgeLabel(35)).toBe('Adult');
    expect(getPassengerAgeLabel(60)).toBe('Senior (60+)');
  });

  it('calculates senior priority for male >= 60 and female >= 45', () => {
    expect(isSeniorEligible(45, 'FEMALE')).toBe(true);
    expect(isSeniorEligible(44, 'FEMALE')).toBe(false);
    expect(isSeniorEligible(60, 'MALE')).toBe(true);
    expect(isSeniorEligible(59, 'MALE')).toBe(false);
    expect(isSeniorEligible(60, 'OTHER')).toBe(true);
  });

  it('computes visual themes accurately', () => {
    const unitAvail = { id: 'u1', status: 'AVAILABLE' };
    expect(getUnitVisualTheme(unitAvail, true).state).toBe('SELECTED');
    expect(getUnitVisualTheme(unitAvail, false).state).toBe('AVAILABLE');

    const maleBooked = { id: 'u2', status: 'BOOKED', occupantGender: 'MALE' };
    expect(getUnitVisualTheme(maleBooked, false).state).toBe('MALE_BOOKED');

    const femaleBooked = { id: 'u3', status: 'BOOKED', occupantGender: 'FEMALE' };
    expect(getUnitVisualTheme(femaleBooked, false).state).toBe('FEMALE_BOOKED');

    const femaleOnlyBlocked = { id: 'u4', status: 'AVAILABLE', genderRestriction: 'FEMALE_ONLY' };
    expect(getUnitVisualTheme(femaleOnlyBlocked, false, true).state).toBe('FEMALE_RESTRICTED');
  });
});
