export function calcNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  const difference = Math.round((end - start) / (1000 * 60 * 60 * 24));
  return Number.isFinite(difference) && difference > 0 ? difference : 0;
}
