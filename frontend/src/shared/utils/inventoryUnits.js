export function isUnitAvailable(unit) {
  return String(unit?.status || '').toUpperCase() === 'AVAILABLE';
}

export function isChairCarUnit(unit) {
  return /CHAIR|(^|[^A-Z])CC([^A-Z]|$)|(^|[^A-Z])EC([^A-Z]|$)/i.test(
    `${unit?.coachClass || ''} ${unit?.seatType || ''}`,
  );
}

export function isAdjacentFemaleUnitBlocked(unit, units, passengerGender, familyBooking) {
  if (familyBooking || String(passengerGender || '').toUpperCase() !== 'MALE' || !unit?.adjacentUnitLabel) {
    return false;
  }
  const adjacentLabels = String(unit.adjacentUnitLabel).split('<->').map((label) => label.trim());
  return units.some((adjacent) => {
    if ((unit.id != null && adjacent.id === unit.id) || !adjacentLabels.includes(adjacent.unitLabel)) return false;
    const status = String(adjacent.status || '').toUpperCase();
    return ['BOOKED', 'LOCKED', 'RESERVED'].includes(status)
      && String(adjacent.occupantGender || '').toUpperCase() === 'FEMALE';
  });
}

export function getPassengerAgeLabel(age) {
  if (age === '' || age === null || age === undefined || !Number.isFinite(Number(age))) return '';
  if (Number(age) >= 60) return 'Senior (60+)';
  if (Number(age) < 12) return 'Child (under 12)';
  return 'Adult';
}
