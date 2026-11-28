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

export function isSeniorEligible(age, gender) {
  if (age === '' || age === null || age === undefined || !Number.isFinite(Number(age))) return false;
  const num = Number(age);
  const g = String(gender || '').toUpperCase();
  if (g === 'FEMALE') return num >= 45;
  if (g === 'MALE') return num >= 60;
  return num >= 60;
}

export function getUnitVisualTheme(unit, isSelected, isBlocked = false) {
  if (isSelected) {
    return {
      state: 'SELECTED',
      badge: 'Selected',
      className: 'border-emerald-600 bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/40',
      interactive: true,
    };
  }

  const available = isUnitAvailable(unit);
  const femaleOnly = String(unit?.genderRestriction || '').toUpperCase() === 'FEMALE_ONLY';
  const occupantGender = String(unit?.occupantGender || '').toUpperCase();

  if (!available) {
    if (occupantGender === 'FEMALE') {
      return {
        state: 'FEMALE_BOOKED',
        badge: 'Female Booked',
        className: 'border-rose-200 bg-rose-50/90 text-rose-900 cursor-not-allowed opacity-90',
        interactive: false,
      };
    }
    if (occupantGender === 'MALE') {
      return {
        state: 'MALE_BOOKED',
        badge: 'Male Booked',
        className: 'border-indigo-200 bg-indigo-50/90 text-indigo-900 cursor-not-allowed opacity-90',
        interactive: false,
      };
    }
    if (femaleOnly) {
      return {
        state: 'FEMALE_BOOKED',
        badge: 'Female Only (Booked)',
        className: 'border-rose-200 bg-rose-50/90 text-rose-900 cursor-not-allowed opacity-90',
        interactive: false,
      };
    }
    return {
      state: 'LOCKED',
      badge: unit?.status || 'Unavailable',
      className: 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed',
      interactive: false,
    };
  }

  if (femaleOnly && isBlocked) {
    return {
      state: 'FEMALE_RESTRICTED',
      badge: 'Female-Only',
      className: 'border-rose-200 bg-rose-50/80 text-rose-800 cursor-not-allowed opacity-80',
      interactive: false,
    };
  }

  if (isBlocked) {
    return {
      state: 'BLOCKED',
      badge: 'Safety Restricted',
      className: 'border-amber-200 bg-amber-50 text-amber-900 cursor-not-allowed opacity-80',
      interactive: false,
    };
  }

  if (femaleOnly) {
    return {
      state: 'FEMALE_AVAILABLE',
      badge: 'Female-Only',
      className: 'border-rose-300 bg-rose-50/50 text-rose-900 hover:border-emerald-500 hover:bg-rose-50 shadow-xs',
      interactive: true,
    };
  }

  return {
    state: 'AVAILABLE',
    badge: 'Available',
    className: 'border-slate-300 bg-white text-slate-800 hover:border-emerald-500 hover:bg-emerald-50/50 shadow-xs',
    interactive: true,
  };
}
