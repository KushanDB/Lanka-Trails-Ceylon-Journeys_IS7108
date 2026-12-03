// Create (/admin/packages/new) or edit (/admin/packages/:id/edit) a tour package.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import FormField from '../../components/FormField';
import { ErrorAlert, Loading, Spinner } from '../../components/Feedback';

const EMPTY = {
  packageCode: '', name: '', description: '', durationDays: '', basePrice: '', maxTravellers: '',
  itinerary: '', includedItems: '', excludedItems: '', imageUrl: '', partnerServiceCode: '',
  destinationIds: [], isActive: true,
};

export default function AdminPackageFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [destinations, setDestinations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loads = [api.listDestinations({ includeInactive: true })];
    if (editing) loads.push(api.getPackage(id));
    Promise.all(loads)
      .then(([dests, p]) => {
        setDestinations(dests);
        if (p) {
          setForm({
            packageCode: p.packageCode, name: p.name, description: p.description,
            durationDays: String(p.durationDays), basePrice: String(p.basePrice), maxTravellers: String(p.maxTravellers),
            itinerary: p.itinerary.join('\n'), includedItems: p.includedItems.join('\n'), excludedItems: p.excludedItems.join('\n'),
            imageUrl: p.imageUrl || '', partnerServiceCode: p.partnerServiceCode,
            destinationIds: p.destinations.map((d) => d.id), isActive: p.isActive,
          });
        }
      })
      .catch(setLoadError)
      .finally(() => setLoading(false));
  }, [editing, id]);

  function update(e) {
    const { name, value, type, checked } = e.target;
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value });
  }

  function toggleDestination(destId) {
    const ids = form.destinationIds.includes(destId)
      ? form.destinationIds.filter((x) => x !== destId)
      : [...form.destinationIds, destId];
    setForm({ ...form, destinationIds: ids });
  }

  function validate() {
    const next = {};
    if (!/^[A-Z0-9-]{3,30}$/.test(form.packageCode)) next.packageCode = '3-30 capital letters, digits or hyphens, e.g. PKG-SIG-2D.';
    if (!form.name.trim()) next.name = 'Required.';
    if (!form.description.trim()) next.description = 'Required.';
    const days = Number(form.durationDays);
    if (!Number.isInteger(days) || days < 1 || days > 60) next.durationDays = 'Whole number from 1 to 60.';
    if (!/^\d+(\.\d{1,2})?$/.test(form.basePrice.trim())) next.basePrice = 'An amount like 25000 or 25000.50.';
    const max = Number(form.maxTravellers);
    if (!Number.isInteger(max) || max < 1 || max > 100) next.maxTravellers = 'Whole number from 1 to 100.';
    if (!form.itinerary.trim()) next.itinerary = 'Add at least one line.';
    if (!/^[A-Z0-9-]{3,30}$/.test(form.partnerServiceCode)) next.partnerServiceCode = 'e.g. SVC-SIG-2D (must exist at the partner).';
    if (form.destinationIds.length === 0) next.destinationIds = 'Choose at least one destination.';
    return next;
  }

  async function onSubmit(e) {
    e.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    setError(null);
    const payload = {
      ...form,
      durationDays: Number(form.durationDays),
      basePrice: form.basePrice.trim(),
      maxTravellers: Number(form.maxTravellers),
      currency: 'LKR',
      includedItems: form.includedItems.trim() || null,
      excludedItems: form.excludedItems.trim() || null,
      imageUrl: form.imageUrl.trim() || null,
    };
    try {
      if (editing) await api.updatePackage(id, payload);
      else await api.createPackage(payload);
      navigate('/admin/packages');
    } catch (err) {
      setError(err);
      setErrors(err.fieldErrors());
      setSaving(false);
    }
  }

  if (loading) return <Loading />;
  if (loadError) return <ErrorAlert error={loadError} />;

  const text = (name, label, props = {}) => (
    <FormField label={label} error={errors[name]} hint={props.hint}>
      <input
        name={name}
        className={`input ${props.mono ? 'font-mono' : ''}`}
        value={form[name]}
        onChange={update}
        maxLength={props.maxLength}
        inputMode={props.inputMode}
      />
    </FormField>
  );
  const area = (name, label, rows, hint) => (
    <FormField label={label} error={errors[name]} hint={hint}>
      <textarea name={name} className="input" rows={rows} value={form[name]} onChange={update} />
    </FormField>
  );

  return (
    <>
      <Link to="/admin/packages" className="text-xs font-semibold uppercase tracking-wider text-[#00366f] hover:underline">
        ← Packages
      </Link>
      <h1 className="h1 mt-2">{editing ? 'Edit package' : 'New package'}</h1>

      <form onSubmit={onSubmit} className="glass-panel mt-6 grid gap-4 p-6 sm:grid-cols-2" noValidate>
        <div className="sm:col-span-2">{error && <ErrorAlert error={error} />}</div>
        {text('packageCode', 'Package code', { mono: true, maxLength: 30, hint: 'e.g. PKG-SIG-2D' })}
        {text('name', 'Name', { maxLength: 150 })}
        <div className="sm:col-span-2">{area('description', 'Description', 4)}</div>
        {text('durationDays', 'Duration (days)', { inputMode: 'numeric' })}
        {text('maxTravellers', 'Max travellers per booking', { inputMode: 'numeric' })}
        {text('basePrice', '"From" price per traveller (LKR)', { inputMode: 'decimal', hint: 'Advertised only; real prices come from the partner.' })}
        {text('partnerServiceCode', 'Partner service code', { mono: true, maxLength: 30, hint: 'Links this package to the SOAP partner, e.g. SVC-SIG-2D' })}
        <div className="sm:col-span-2">{area('itinerary', 'Itinerary (one day per line)', 5)}</div>
        {area('includedItems', 'Included (one per line)', 4)}
        {area('excludedItems', 'Not included (one per line)', 4)}
        <div className="sm:col-span-2">{text('imageUrl', 'Image URL (optional)', { maxLength: 255, hint: 'e.g. /images/packages/ella-escape.jpg' })}</div>

        <fieldset className="sm:col-span-2">
          <legend className="label">Destinations</legend>
          <div className="flex flex-wrap gap-2">
            {destinations.map((d) => (
              <label
                key={d.id}
                className={`flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition ${
                  form.destinationIds.includes(d.id)
                    ? 'border-[#00366f] bg-[#b6d8f1]/35 font-medium text-[#00366f]'
                    : 'border-[#00366f]/15 bg-white/75 text-[#475a6b]'
                }`}
              >
                <input
                  type="checkbox"
                  className="accent-[#00366f]"
                  checked={form.destinationIds.includes(d.id)}
                  onChange={() => toggleDestination(d.id)}
                />
                {d.name}{!d.isActive && ' (inactive)'}
              </label>
            ))}
          </div>
          {errors.destinationIds && <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.destinationIds}</p>}
        </fieldset>

        <label className="flex items-center gap-2.5 text-sm font-medium text-[#00366f]">
          <input type="checkbox" name="isActive" checked={form.isActive} onChange={update} className="h-4 w-4 accent-[#00366f]" />
          Active (visible and bookable)
        </label>
        <div className="flex justify-end gap-3 sm:col-span-2">
          <Link to="/admin/packages" className="btn-outline">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving && <Spinner className="h-4 w-4" />} {editing ? 'Save changes' : 'Create package'}
          </button>
        </div>
      </form>
    </>
  );
}
