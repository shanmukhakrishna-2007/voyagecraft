import { useEffect, useState } from 'react';
import { Plus, Trash2, Upload, Image as ImageIcon, Eye, X, MapPin, Package, Pencil } from 'lucide-react';
import client, { getApiErrorMessage } from '../../shared/api/client';
import StatusPill from '../portal/components/StatusPill';

function compressImageFile(file, maxWidth = 960, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const EMPTY_FORM = {
  title: '',
  slug: '',
  destination: '',
  summary: '',
  coverImageUrl: '',
  durationDays: 3,
  basePrice: 12000,
  discountPct: 10,
  maxCapacity: 20,
};

const EMPTY_LEG = {
  legOrder: 1,
  inventoryId: '',
  inventoryType: 'AIRWAY',
  legTitle: '',
  placeName: '',
  placeImageUrl: '',
  notes: '',
};

export function AdminPackagesPage() {
  const [packages, setPackages] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [previewPkg, setPreviewPkg] = useState(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [placeGallery, setPlaceGallery] = useState([{ placeName: '', imageUrl: '', caption: '' }]);
  const [legs, setLegs] = useState([EMPTY_LEG]);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [pkgRes, invRes] = await Promise.all([
        client.get('/api/packages'),
        client.get('/api/inventory'),
      ]);
      setPackages(Array.isArray(pkgRes.data) ? pkgRes.data : []);
      setInventory(Array.isArray(invRes.data) ? invRes.data : []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setPlaceGallery([{ placeName: '', imageUrl: '', caption: '' }]);
    setLegs([EMPTY_LEG]);
    setShowForm(false);
  };

  const handleStartCreate = () => {
    setError('');
    setSuccess('');
    if (showForm && !editingId) {
      resetForm();
      return;
    }
    setEditingId(null);
    setForm(EMPTY_FORM);
    setPlaceGallery([{ placeName: '', imageUrl: '', caption: '' }]);
    setLegs([EMPTY_LEG]);
    setShowForm(true);
  };

  const handleStartEdit = (pkg) => {
    setError('');
    setSuccess('');
    setEditingId(pkg.id);
    setForm({
      title: pkg.title || '',
      slug: pkg.slug || '',
      destination: pkg.destination || '',
      summary: pkg.summary || '',
      coverImageUrl: pkg.coverImageUrl || '',
      durationDays: pkg.durationDays || 3,
      basePrice: pkg.basePrice || 12000,
      discountPct: pkg.discountPct ?? 0,
      maxCapacity: pkg.maxCapacity || 20,
    });
    setPlaceGallery(
      pkg.placeGallery?.length
        ? pkg.placeGallery.map((p) => ({
            placeName: p.placeName || '',
            imageUrl: p.imageUrl || '',
            caption: p.caption || '',
          }))
        : [{ placeName: '', imageUrl: '', caption: '' }]
    );
    setLegs(
      pkg.legs?.length
        ? pkg.legs.map((l, idx) => ({
            legOrder: l.legOrder || idx + 1,
            inventoryId: l.inventoryId || '',
            inventoryType: l.inventoryType || 'AIRWAY',
            legTitle: l.legTitle || '',
            placeName: l.placeName || '',
            placeImageUrl: l.placeImageUrl || '',
            notes: l.notes || '',
          }))
        : [EMPTY_LEG]
    );
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (pkg) => {
    if (!window.confirm(`Delete package "${pkg.title}" permanently?`)) return;
    setError('');
    setSuccess('');
    setDeletingId(pkg.id);
    try {
      await client.delete(`/api/packages/${pkg.id}`);
      if (editingId === pkg.id) resetForm();
      setSuccess(`Deleted package "${pkg.title}".`);
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  const handleTitleChange = (val) => {
    const autoSlug = val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    setForm((prev) => ({
      ...prev,
      title: val,
      slug: editingId ? prev.slug : prev.slug || autoSlug,
    }));
  };

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      setForm((prev) => ({ ...prev, coverImageUrl: dataUrl }));
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePlaceImageUpload = async (idx, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      setPlaceGallery((prev) => prev.map((p, i) => (i === idx ? { ...p, imageUrl: dataUrl } : p)));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleLegImageUpload = async (idx, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      setLegs((prev) => prev.map((l, i) => (i === idx ? { ...l, placeImageUrl: dataUrl } : l)));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleLegInventoryChange = (idx, invId) => {
    const found = inventory.find((item) => item && item.id === invId);
    setLegs((prev) =>
      prev.map((l, i) =>
        i === idx
          ? {
              ...l,
              inventoryId: invId,
              inventoryType: found?.inventoryType || l.inventoryType,
              legTitle: found ? `${found.title} (${found.origin || ''} → ${found.destination || ''})` : l.legTitle,
              placeName: found?.destination || l.placeName,
            }
          : l
      )
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const validLegs = legs.filter((l) => l.inventoryId && l.legTitle.trim());
    if (validLegs.length === 0) {
      setError('Add at least one valid inventory leg to this package.');
      return;
    }

    const cleanedGallery = placeGallery
      .filter((p) => p.imageUrl?.trim())
      .map((p) => ({
        placeName: p.placeName?.trim() || form.destination,
        imageUrl: p.imageUrl.trim(),
        caption: p.caption?.trim() || '',
      }));

    setSaving(true);
    try {
      const payload = {
        slug: form.slug.trim() || `pkg-${Date.now()}`,
        title: form.title.trim(),
        destination: form.destination.trim(),
        summary: form.summary.trim(),
        coverImageUrl: form.coverImageUrl.trim() || null,
        placeGallery: cleanedGallery,
        durationDays: Number(form.durationDays),
        basePrice: Number(form.basePrice),
        discountPct: Number(form.discountPct || 0),
        maxCapacity: Number(form.maxCapacity),
        legs: validLegs.map((l, idx) => ({
          legOrder: idx + 1,
          inventoryId: l.inventoryId,
          inventoryType: l.inventoryType,
          legTitle: l.legTitle.trim(),
          placeName: l.placeName?.trim() || null,
          placeImageUrl: l.placeImageUrl?.trim() || null,
          notes: l.notes?.trim() || null,
        })),
      };

      if (editingId) {
        await client.put(`/api/packages/${editingId}`, payload);
        setSuccess(`Updated package "${payload.title}".`);
      } else {
        await client.post('/api/packages', payload);
        setSuccess(`Created package "${payload.title}".`);
      }

      resetForm();
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-['Sora'] text-2xl font-bold text-slate-900">Curated Packages</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create, edit, preview, and delete multi-modal travel bundles with cover photos and place galleries.
          </p>
        </div>
        <button
          type="button"
          onClick={handleStartCreate}
          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
        >
          {showForm && !editingId ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showForm && !editingId ? 'Close Form' : 'Create Package'}
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
          {success}
        </div>
      )}

      {/* Create / Edit Package Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="vc-card rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-['Sora'] text-lg font-bold text-slate-900">
              {editingId ? 'Edit Package' : 'Create New Package'}
            </h2>
            <button type="button" onClick={resetForm} className="p-1.5 rounded-full hover:bg-slate-100 text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Package Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="e.g. Goa Coastal Escape — 4D/3N"
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Slug *</label>
              <input
                required
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                placeholder="goa-coastal-escape-4d3n"
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Destination *</label>
              <input
                required
                value={form.destination}
                onChange={(e) => setForm({ ...form, destination: e.target.value })}
                placeholder="Goa (GOI)"
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Summary *</label>
            <textarea
              required
              rows={2}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="Highlights of flights, stays, cruises, and sightseeing included..."
              className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Duration (Days)</label>
              <input
                type="number"
                min={1}
                required
                value={form.durationDays}
                onChange={(e) => setForm({ ...form, durationDays: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Base Price (₹)</label>
              <input
                type="number"
                min={1}
                required
                value={form.basePrice}
                onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Discount (%)</label>
              <input
                type="number"
                min={0}
                max={90}
                value={form.discountPct}
                onChange={(e) => setForm({ ...form, discountPct: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Max Capacity</label>
              <input
                type="number"
                min={1}
                required
                value={form.maxCapacity}
                onChange={(e) => setForm({ ...form, maxCapacity: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          {/* Package Cover Image + Live Preview */}
          <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-emerald-600" /> Package Cover Image
              </span>
              <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-800">
                <Upload className="w-3.5 h-3.5" /> Upload Photo
                <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
              </label>
            </div>
            <input
              value={form.coverImageUrl}
              onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })}
              placeholder="Paste image URL (https://...) or click Upload Photo"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800"
            />
            {form.coverImageUrl && (
              <div className="relative h-44 w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img src={form.coverImageUrl} alt="Cover preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, coverImageUrl: '' })}
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-slate-900/75 text-white hover:bg-red-600"
                  aria-label="Remove cover image"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Places Included Photo Gallery + Live Previews */}
          <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-emerald-600" /> Places Included in Package (Photos & Previews)
              </span>
              <button
                type="button"
                onClick={() => setPlaceGallery((prev) => [...prev, { placeName: '', imageUrl: '', caption: '' }])}
                className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1 hover:bg-emerald-100"
              >
                <Plus className="w-3.5 h-3.5" /> Add Place Photo
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {placeGallery.map((place, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      value={place.placeName}
                      onChange={(e) =>
                        setPlaceGallery((prev) => prev.map((p, i) => (i === idx ? { ...p, placeName: e.target.value } : p)))
                      }
                      placeholder={`Place ${idx + 1} Name (e.g. Baga Beach)`}
                      className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold"
                    />
                    <label className="cursor-pointer px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1">
                      <Upload className="w-3.5 h-3.5" /> File
                      <input type="file" accept="image/*" onChange={(e) => handlePlaceImageUpload(idx, e)} className="hidden" />
                    </label>
                    {placeGallery.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setPlaceGallery((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <input
                    value={place.imageUrl}
                    onChange={(e) =>
                      setPlaceGallery((prev) => prev.map((p, i) => (i === idx ? { ...p, imageUrl: e.target.value } : p)))
                    }
                    placeholder="Place image URL or upload file above"
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />

                  <input
                    value={place.caption}
                    onChange={(e) =>
                      setPlaceGallery((prev) => prev.map((p, i) => (i === idx ? { ...p, caption: e.target.value } : p)))
                    }
                    placeholder="Short highlight caption (optional)"
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />

                  {place.imageUrl && (
                    <div className="relative h-32 w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                      <img src={place.imageUrl} alt={place.placeName || 'Place preview'} className="w-full h-full object-cover" />
                      {place.placeName && (
                        <span className="absolute bottom-2 left-2 px-2.5 py-0.5 rounded-full bg-slate-900/75 text-white text-[11px] font-semibold">
                          {place.placeName}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Inventory Legs */}
          <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Package className="w-4 h-4 text-emerald-600" /> Included Inventory Legs *
              </span>
              <button
                type="button"
                onClick={() =>
                  setLegs((prev) => [
                    ...prev,
                    { ...EMPTY_LEG, legOrder: prev.length + 1, inventoryType: 'ACCOMMODATION' },
                  ])
                }
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Leg
              </button>
            </div>

            {legs.map((leg, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <select
                    required
                    value={leg.inventoryId}
                    onChange={(e) => handleLegInventoryChange(idx, e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs bg-white"
                  >
                    <option value="">Select live inventory item...</option>
                    {inventory.map((item) => (
                      <option key={item.id} value={item.id}>
                        [{item.inventoryType}] {item.title} ({item.origin} → {item.destination})
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    value={leg.legTitle}
                    onChange={(e) =>
                      setLegs((prev) => prev.map((l, i) => (i === idx ? { ...l, legTitle: e.target.value } : l)))
                    }
                    placeholder="Leg Title"
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      value={leg.notes}
                      onChange={(e) =>
                        setLegs((prev) => prev.map((l, i) => (i === idx ? { ...l, notes: e.target.value } : l)))
                      }
                      placeholder="Notes (e.g. Breakfast included)"
                      className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    />
                    {legs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setLegs((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-2 rounded-lg text-red-500 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={leg.placeImageUrl}
                    onChange={(e) =>
                      setLegs((prev) => prev.map((l, i) => (i === idx ? { ...l, placeImageUrl: e.target.value } : l)))
                    }
                    placeholder="Optional leg/place image URL"
                    className="flex-1 min-w-[200px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                  <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold flex items-center gap-1">
                    <Upload className="w-3.5 h-3.5" /> Upload Leg Photo
                    <input type="file" accept="image/*" onChange={(e) => handleLegImageUpload(idx, e)} className="hidden" />
                  </label>
                  {leg.placeImageUrl && (
                    <img src={leg.placeImageUrl} alt={leg.legTitle} className="h-10 w-16 rounded-lg object-cover border border-slate-200" />
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Package'}
            </button>
          </div>
        </form>
      )}

      {/* Live Packages Grid with Preview, Edit & Delete */}
      {loading ? (
        <p className="text-sm text-slate-500">Loading packages...</p>
      ) : packages.length === 0 ? (
        <div className="vc-card rounded-2xl p-8 text-center text-sm text-slate-500">
          No packages found in the database yet. Click <strong>Create Package</strong> to add one.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {packages.map((pkg) => {
            const galleryCount =
              (pkg.placeGallery?.length || 0) +
              (pkg.legs?.filter((l) => l.placeImageUrl)?.length || 0);
            return (
              <div key={pkg.id} className="vc-card rounded-2xl overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="relative h-40 w-full bg-gradient-to-br from-emerald-100 via-sky-100 to-violet-100 overflow-hidden">
                    {pkg.coverImageUrl ? (
                      <img src={pkg.coverImageUrl} alt={pkg.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs font-semibold">
                        No cover image uploaded
                      </div>
                    )}
                    <div className="absolute top-3 left-3">
                      <StatusPill status={pkg.status} />
                    </div>
                    <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-slate-900/75 text-white text-[11px] font-semibold">
                      {galleryCount} place {galleryCount === 1 ? 'photo' : 'photos'}
                    </span>
                  </div>

                  <div className="p-4 space-y-2">
                    <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {pkg.destination} · {pkg.durationDays}D
                    </p>
                    <h3 className="font-['Sora'] text-base font-bold text-slate-900">{pkg.title}</h3>
                    <p className="text-xs text-slate-600 line-clamp-2">{pkg.summary}</p>
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-slate-200/70 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] text-slate-500">Final Price</span>
                      <p className="font-['Space_Grotesk'] text-lg font-bold text-slate-900">
                        ₹{Number(pkg.finalPrice || 0).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewPkg(pkg)}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> Preview
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(pkg)}
                      className="flex-1 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === pkg.id}
                      onClick={() => handleDelete(pkg)}
                      className="flex-1 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> {deletingId === pkg.id ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Admin Place Images Preview Modal */}
      {previewPkg && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="vc-card rounded-3xl max-w-3xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-5 bg-white">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-['Sora'] text-xl font-bold text-slate-900">{previewPkg.title}</h2>
                <p className="text-xs text-slate-500">{previewPkg.destination} · {previewPkg.durationDays} days</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPkg(null)}
                className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {previewPkg.coverImageUrl && (
              <div className="h-56 w-full rounded-2xl overflow-hidden border border-slate-200">
                <img src={previewPkg.coverImageUrl} alt={previewPkg.title} className="w-full h-full object-cover" />
              </div>
            )}

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Included Place Photos</h3>
              {(() => {
                const photos = [
                  ...(previewPkg.placeGallery || []),
                  ...(previewPkg.legs || [])
                    .filter((l) => l.placeImageUrl)
                    .map((l) => ({ placeName: l.placeName || l.legTitle, imageUrl: l.placeImageUrl, caption: l.notes || '' })),
                ];
                if (photos.length === 0) {
                  return <p className="text-xs text-slate-500">No place photos uploaded for this package yet.</p>;
                }
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {photos.map((photo, idx) => (
                      <div key={idx} className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                        <img src={photo.imageUrl} alt={photo.placeName} className="h-40 w-full object-cover" />
                        <div className="p-3">
                          <p className="text-xs font-bold text-slate-900">{photo.placeName}</p>
                          {photo.caption && <p className="text-[11px] text-slate-500 mt-0.5">{photo.caption}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminPackagesPage;