import { describe, expect, it } from 'vitest';
import {
  getPassengerAgeLabel,
  isAdjacentFemaleUnitBlocked,
  isChairCarUnit,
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
});
