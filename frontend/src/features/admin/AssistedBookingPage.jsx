import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, LoaderCircle, Plus, Trash2, UserRoundPlus } from 'lucide-react';
import client, { getApiErrorMessage } from '../../shared/api/client';
import AirwaysSeatMap from '../../shared/components/AirwaysSeatMap';
import RailwaysSeatMap from '../../shared/components/RailwaysSeatMap';
import RoadwaysSeatMap from '../../shared/components/RoadwaysSeatMap';
import StaysRoomSelector from '../../shared/components/StaysRoomSelector';
import WaterwaysCabinMap from '../../shared/components/WaterwaysCabinMap';

const EMPTY_PASSENGER = { name: '', age: '', gender: '', berthPreference: '', unitId: '', unitLabel: '' };
const asList = (data) => (Array.isArray(data) ? data : data?.content || []);
const SEAT_MAPS = {
  AIRWAY: AirwaysSeatMap,
  RAILWAY: RailwaysSeatMap,
  ROADWAY: RoadwaysSeatMap,
  WATERWAY: WaterwaysCabinMap,
  ACCOMMODATION: StaysRoomSelector,
};

export default function AssistedBookingPage() {
  const [inventory, setInventory] = useState([]);
  const [packages, setPackages] = useState([]);
  const [inventoryError, setInventoryError] = useState('');
  const [packagesError, setPackagesError] = useState('');
  const [loadingInventory, setLoadingInventory] = useState(true);
  const [loadingPackages, setLoadingPackages] = useState(true);
  const [bookingType, setBookingType] = useState('inventory');
  const [inventoryId, setInventoryId] = useState('');
  const [packageId, setPackageId] = useState('');
  const [passengers, setPassengers] = useState([{ ...EMPTY_PASSENGER }]);
  const [activePassengerIndex, setActivePassengerIndex] = useState(0);
  const [customer, setCustomer] = useState({ name: '', email: '', phone: '' });
  const [options, setOptions] = useState({
    familyBooking: false,
    stayOptions: '',
    mealPlan: '',
    supportNote: '',
  });
  const [stayOccupancy, setStayOccupancy] = useState({ adults: 1, children: 0 });
  const [stayDates, setStayDates] = useState({ checkIn: '', checkOut: '' });
  const [stayRequests, setStayRequests] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [booking, setBooking] = useState(null);

  useEffect(() => {
    let active = true;
    client.get('/api/inventory')
      .then(({ data }) => {
        if (active) setInventory(asList(data));
      })
      .catch((requestError) => {
        if (active) setInventoryError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoadingInventory(false);
      });
    client.get('/api/packages')
      .then(({ data }) => {
        if (active) setPackages(asList(data));
      })
      .catch((requestError) => {
        if (active) setPackagesError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoadingPackages(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedInventory = useMemo(
    () => inventory.find((item) => item && String(item.id) === inventoryId),
    [inventory, inventoryId],
  );
  const selectedPackage = useMemo(
    () => packages.find((item) => item && String(item.id) === packageId),
    [packages, packageId],
  );
  const SeatMap = selectedInventory ? SEAT_MAPS[selectedInventory.inventoryType] : null;
  const isStayInventory = bookingType === 'inventory' && selectedInventory?.inventoryType === 'ACCOMMODATION';
  const bookingFailed = String(booking?.status || '').toUpperCase() === 'FAILED';
  const activePassenger = passengers[activePassengerIndex] || passengers[0];

  const updatePassenger = (index, field, value) => {
    setPassengers((current) => current.map((passenger, passengerIndex) => (
      passengerIndex === index ? { ...passenger, [field]: value } : passenger
    )));
  };

  const updateCustomer = (field, value) => {
    setCustomer((current) => ({ ...current, [field]: value }));
  };

  const selectUnit = (unit) => {
    if (!unit) {
      setPassengers((current) => current.map((passenger, index) => (
        index === activePassengerIndex
          ? { ...passenger, unitId: '', unitLabel: '' }
          : passenger
      )));
      return;
    }
    if (passengers.some((passenger, index) => index !== activePassengerIndex && passenger.unitId === String(unit.id))) {
      setError(`${unit.unitLabel} is already assigned to another passenger.`);
      return;
    }
    setError('');
    setPassengers((current) => current.map((passenger, index) => (
      index === activePassengerIndex
        ? { ...passenger, unitId: String(unit.id), unitLabel: unit.unitLabel }
        : passenger
    )));
  };

  const updateStayOccupancy = (occupancy) => {
    setStayOccupancy(occupancy);
    const targetCount = Math.max(1, Number(occupancy.adults || 0) + Number(occupancy.children || 0));
    setPassengers((current) => {
      if (current.length === targetCount) return current;
      if (current.length > targetCount) return current.slice(0, targetCount);
      return [
        ...current,
        ...Array.from({ length: targetCount - current.length }, () => ({ ...EMPTY_PASSENGER })),
      ];
    });
    setActivePassengerIndex((current) => Math.min(current, targetCount - 1));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setBooking(null);

    const selectedUnitIds = passengers.map((passenger) => passenger.unitId).filter(Boolean);
    if (bookingType === 'inventory' && !inventoryId) {
      setError('Choose an inventory item before creating the booking.');
      return;
    }
    if (bookingType === 'package' && !packageId) {
      setError('Choose a package before creating the booking.');
      return;
    }
    if (selectedUnitIds.length > 0 && selectedUnitIds.length !== passengers.length) {
      setError('Select an available unit for every passenger, or leave all unit selections empty.');
      return;
    }
    if (new Set(selectedUnitIds).size !== selectedUnitIds.length) {
      setError('Each passenger must have a different unit selected.');
      return;
    }

    const payload = {
      inventoryId: bookingType === 'inventory' ? inventoryId : null,
      inventoryType: bookingType === 'inventory' ? selectedInventory?.inventoryType : null,
      packageId: bookingType === 'package' ? packageId : null,
      unitIds: bookingType === 'inventory' && selectedUnitIds.length ? selectedUnitIds : null,
      seatLabels: null,
      passengers: passengers.map(({ name, age, gender, berthPreference }) => ({
        name: name.trim(),
        age: age === '' ? null : Number(age),
        gender: gender || null,
        berthPreference: berthPreference || null,
      })),
      customerName: customer.name.trim(),
      customerEmail: customer.email.trim(),
      customerPhone: customer.phone.trim() || null,
      familyBooking: options.familyBooking,
      stayOptions: isStayInventory
        ? [
          options.stayOptions.trim(),
          stayDates.checkIn && `Check-in: ${stayDates.checkIn}`,
          stayDates.checkOut && `Check-out: ${stayDates.checkOut}`,
          `Occupancy: ${stayOccupancy.adults} adult(s), ${stayOccupancy.children} child(ren)`,
          stayRequests.trim() && `Requests: ${stayRequests.trim()}`,
        ].filter(Boolean).join(' · ') || null
        : options.stayOptions.trim() || null,
      mealPlan: options.mealPlan.trim() || null,
      supportNote: options.supportNote.trim() || null,
    };

    setSubmitting(true);
    try {
      const { data } = await client.post('/api/bookings/admin-assisted', payload);
      setBooking(data);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">Customer support</p>
        <h1 className="mt-1 font-['Space_Grotesk'] text-2xl font-bold text-slate-900">Assisted booking</h1>
        <p className="mt-1 text-sm text-slate-500">Create a booking for a customer using current inventory and package availability.</p>
      </div>

      {booking && (
        <div
          role={bookingFailed ? 'alert' : 'status'}
          className={`portal-glass flex items-start gap-3 rounded-2xl border p-4 ${
            bookingFailed ? 'border-rose-200' : 'border-emerald-200'
          }`}
        >
          {bookingFailed
            ? <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
            : <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />}
          <div className="min-w-0">
            <p className="font-semibold text-slate-800">{bookingFailed ? 'Booking could not be completed' : 'Booking created'}</p>
            <p className="mt-1 text-sm text-slate-600">
              Reference: <span className="font-mono font-semibold">{booking.bookingReference || booking.id}</span>
              {booking.status ? ` · ${booking.status}` : ''}
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-8">
          <section className="portal-glass space-y-4 rounded-2xl p-5 sm:p-6">
            <div>
              <h2 className="font-['Space_Grotesk'] text-base font-bold text-slate-800">Trip selection</h2>
              <p className="mt-1 text-xs text-slate-500">Options are loaded directly from the booking services.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'inventory', label: 'Individual inventory' },
                { id: 'package', label: 'Curated package' },
              ].map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    setBookingType(option.id);
                    setError('');
                  }}
                  className={`rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                    bookingType === option.id
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-white'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {bookingType === 'inventory' ? (
              <div className="space-y-3">
                <label htmlFor="assisted-inventory" className="block text-xs font-semibold text-slate-600">Available inventory</label>
                <select
                  id="assisted-inventory"
                  required
                  value={inventoryId}
                  onChange={(event) => {
                    setInventoryId(event.target.value);
                    setActivePassengerIndex(0);
                    setPassengers((current) => current.map((passenger) => ({ ...passenger, unitId: '', unitLabel: '' })));
                    const item = inventory.find((entry) => String(entry.id) === event.target.value);
                    if (item?.inventoryType === 'ACCOMMODATION') {
                      setStayOccupancy({ adults: passengers.length, children: 0 });
                    }
                  }}
                  disabled={loadingInventory}
                  className="w-full rounded-xl border border-slate-200 bg-white/85 px-3.5 py-3 text-sm focus:border-emerald-600 focus:outline-none"
                >
                  <option value="">{loadingInventory ? 'Loading inventory…' : 'Select an inventory item'}</option>
                  {inventory.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title} · {item.inventoryType} · {item.availableUnits ?? '—'} available · ₹{Number(item.effectivePrice ?? item.basePrice ?? 0).toLocaleString('en-IN')}
                    </option>
                  ))}
                </select>
                {inventoryError && <p role="alert" className="text-xs text-rose-700">Inventory could not be loaded: {inventoryError}</p>}
                {selectedInventory && (
                  <div className="rounded-xl border border-slate-200 bg-white/60 p-3 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">{selectedInventory.title}</span>
                    <span> · {selectedInventory.origin || '—'} → {selectedInventory.destination}</span>
                    <span> · {selectedInventory.availableUnits} of {selectedInventory.totalUnits} available</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <label htmlFor="assisted-package" className="block text-xs font-semibold text-slate-600">Available packages</label>
                <select
                  id="assisted-package"
                  required
                  value={packageId}
                  onChange={(event) => setPackageId(event.target.value)}
                  disabled={loadingPackages}
                  className="w-full rounded-xl border border-slate-200 bg-white/85 px-3.5 py-3 text-sm focus:border-emerald-600 focus:outline-none"
                >
                  <option value="">{loadingPackages ? 'Loading packages…' : 'Select a package'}</option>
                  {packages.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title} · {item.destination} · {item.remainingSlots ?? '—'} slots · ₹{Number(item.finalPrice ?? item.basePrice ?? 0).toLocaleString('en-IN')} / traveller
                    </option>
                  ))}
                </select>
                {packagesError && <p role="alert" className="text-xs text-rose-700">Packages could not be loaded: {packagesError}</p>}
                {selectedPackage && (
                  <div className="rounded-xl border border-slate-200 bg-white/60 p-3">
                    <p className="text-sm font-semibold text-slate-800">{selectedPackage.title}</p>
                    <p className="mt-1 text-xs text-slate-600">{selectedPackage.summary || selectedPackage.destination}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(selectedPackage.legs || []).map((leg) => (
                        <span key={leg.id || leg.inventoryId} className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                          {leg.legTitle} · {leg.inventoryType}
                          {leg.liveAvailableUnits != null ? ` · ${leg.liveAvailableUnits} available` : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="portal-glass space-y-4 rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-['Space_Grotesk'] text-base font-bold text-slate-800">Passenger details</h2>
                <p className="mt-1 text-xs text-slate-500">Add one passenger for each traveller in this booking.</p>
              </div>
              {!isStayInventory && (
                <button
                  type="button"
                  onClick={() => {
                    setActivePassengerIndex(passengers.length);
                    setPassengers((current) => [...current, { ...EMPTY_PASSENGER }]);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <Plus className="h-3.5 w-3.5" /> Add passenger
                </button>
              )}
            </div>

            <div className="space-y-3">
              {passengers.map((passenger, index) => {
                return (
                  <div key={index} className="rounded-xl border border-slate-200 bg-white/55 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Passenger {index + 1}</p>
                      {passengers.length > 1 && !isStayInventory && (
                        <button
                          type="button"
                          aria-label={`Remove passenger ${index + 1}`}
                          onClick={() => {
                            setPassengers((current) => current.filter((_, passengerIndex) => passengerIndex !== index));
                            setActivePassengerIndex((current) => Math.min(current, passengers.length - 2));
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <input
                        required
                        value={passenger.name}
                        onChange={(event) => updatePassenger(index, 'name', event.target.value)}
                        placeholder="Full name"
                        aria-label={`Passenger ${index + 1} name`}
                        className="rounded-xl border border-slate-200 bg-white/85 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                      />
                      <input
                        type="number"
                        min="0"
                        value={passenger.age}
                        onChange={(event) => updatePassenger(index, 'age', event.target.value)}
                        placeholder="Age"
                        aria-label={`Passenger ${index + 1} age`}
                        className="rounded-xl border border-slate-200 bg-white/85 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                      />
                      <select
                        value={passenger.gender}
                        onChange={(event) => updatePassenger(index, 'gender', event.target.value)}
                        aria-label={`Passenger ${index + 1} gender`}
                        className="rounded-xl border border-slate-200 bg-white/85 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                      >
                        <option value="">Gender (optional)</option>
                        <option value="MALE">Male</option>
                        <option value="FEMALE">Female</option>
                        <option value="OTHER">Other</option>
                      </select>
                      <select
                        value={passenger.berthPreference}
                        onChange={(event) => updatePassenger(index, 'berthPreference', event.target.value)}
                        aria-label={`Passenger ${index + 1} berth preference`}
                        className="rounded-xl border border-slate-200 bg-white/85 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                      >
                        <option value="">Berth preference (optional)</option>
                        <option value="LOWER">Lower</option>
                        <option value="MIDDLE">Middle</option>
                        <option value="UPPER">Upper</option>
                        <option value="AISLE">Aisle</option>
                        <option value="WINDOW">Window</option>
                      </select>
                    </div>
                    {bookingType === 'inventory' && selectedInventory?.inventoryType !== 'ACCOMMODATION' && passenger.unitLabel && (
                      <p className="mt-2 text-xs font-medium text-emerald-800">Selected unit: {passenger.unitLabel}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {bookingType === 'inventory' && inventoryId && SeatMap && (
            <section className="portal-glass space-y-4 rounded-2xl p-5 sm:p-6">
              <div>
                <h2 className="font-['Space_Grotesk'] text-base font-bold text-slate-800">Live seat and unit selection</h2>
                <p className="mt-1 text-xs text-slate-500">Choose a passenger, then select an available unit from the live map.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {passengers.map((passenger, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => setActivePassengerIndex(index)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      activePassengerIndex === index
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white/70 text-slate-600'
                    }`}
                  >
                    Passenger {index + 1}{passenger.unitLabel ? ` · ${passenger.unitLabel}` : ''}
                  </button>
                ))}
              </div>
              {SeatMap === RoadwaysSeatMap ? (
                <RoadwaysSeatMap
                  inventoryId={inventoryId}
                  selectedUnitId={activePassenger?.unitId}
                  onSelect={selectUnit}
                  passengerGender={activePassenger?.gender || 'OTHER'}
                  onPassengerGenderChange={(gender) => updatePassenger(activePassengerIndex, 'gender', gender)}
                  familyBooking={options.familyBooking}
                  onFamilyBookingChange={(familyBooking) => setOptions((current) => ({ ...current, familyBooking }))}
                />
              ) : SeatMap === StaysRoomSelector ? (
                <StaysRoomSelector
                  inventoryId={inventoryId}
                  selectedUnitId={activePassenger?.unitId}
                  onSelect={selectUnit}
                  occupancy={stayOccupancy}
                  onOccupancyChange={updateStayOccupancy}
                  mealPlan={options.mealPlan || 'NO_PREFERENCE'}
                  onMealPlanChange={(mealPlan) => setOptions((current) => ({ ...current, mealPlan }))}
                  checkIn={stayDates.checkIn}
                  checkOut={stayDates.checkOut}
                  onDateChange={(dates) => setStayDates((current) => ({ ...current, ...dates }))}
                  specialRequests={stayRequests}
                  onSpecialRequestsChange={setStayRequests}
                />
              ) : (
                <SeatMap
                  inventoryId={inventoryId}
                  selectedUnitId={activePassenger?.unitId}
                  onSelect={selectUnit}
                />
              )}
            </section>
          )}
        </div>

        <div className="space-y-5 xl:col-span-4">
          <section className="portal-glass space-y-4 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <UserRoundPlus className="h-4 w-4 text-emerald-700" />
              <h2 className="font-['Space_Grotesk'] text-base font-bold text-slate-800">Customer contact</h2>
            </div>
            <input
              required
              value={customer.name}
              onChange={(event) => updateCustomer('name', event.target.value)}
              placeholder="Customer full name"
              className="w-full rounded-xl border border-slate-200 bg-white/85 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
            />
            <input
              required
              type="email"
              value={customer.email}
              onChange={(event) => updateCustomer('email', event.target.value)}
              placeholder="Customer email"
              className="w-full rounded-xl border border-slate-200 bg-white/85 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
            />
            <input
              type="tel"
              value={customer.phone}
              onChange={(event) => updateCustomer('phone', event.target.value)}
              placeholder="Phone (optional)"
              className="w-full rounded-xl border border-slate-200 bg-white/85 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </section>

          <section className="portal-glass space-y-4 rounded-2xl p-5 sm:p-6">
            <h2 className="font-['Space_Grotesk'] text-base font-bold text-slate-800">Booking preferences</h2>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={options.familyBooking}
                onChange={(event) => setOptions((current) => ({ ...current, familyBooking: event.target.checked }))}
                className="accent-emerald-700"
              />
              Family booking
            </label>
            {selectedInventory?.inventoryType !== 'ACCOMMODATION' && (
              <input
                value={options.stayOptions}
                onChange={(event) => setOptions((current) => ({ ...current, stayOptions: event.target.value }))}
                placeholder="Stay options (optional)"
                className="w-full rounded-xl border border-slate-200 bg-white/85 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
              />
            )}
            <input
              value={options.mealPlan}
              onChange={(event) => setOptions((current) => ({ ...current, mealPlan: event.target.value }))}
              placeholder="Meal plan (optional)"
              className="w-full rounded-xl border border-slate-200 bg-white/85 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
            />
            <textarea
              rows={3}
              value={options.supportNote}
              onChange={(event) => setOptions((current) => ({ ...current, supportNote: event.target.value }))}
              placeholder="Internal support note (optional)"
              className="w-full resize-y rounded-xl border border-slate-200 bg-white/85 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </section>

          {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
          <button
            type="submit"
            disabled={submitting || (bookingType === 'inventory' ? loadingInventory || inventory.length === 0 : loadingPackages || packages.length === 0)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {submitting ? 'Creating booking…' : 'Create assisted booking'}
          </button>
        </div>
      </form>
    </div>
  );
}
