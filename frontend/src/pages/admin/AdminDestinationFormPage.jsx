// Create (/admin/destinations/new) or edit (/admin/destinations/:id/edit) a destination.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import FormField from '../../components/FormField';
import { ErrorAlert, Loading, Spinner } from '../../components/Feedback';

const EMPTY = { name: '', slug: '', district: '', shortDescription: '', description: '', highlights: '', imageUrl: '', isActive: true };

function slugify(text) {
  return text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100);
}

export default function AdminDestinationFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [slugTouched, setSlugTouched] = useState(editing);

  useEffect(() => {
    if (!editing) return;
    api.getDestination(id)
      .then((d) => setForm({
        name: d.name, slug: d.slug, district: d.district, shortDescription: d.shortDescription,
        description: d.description, highlights: d.highlights.join('\n'), imageUrl: d.imageUrl || '', isActive: d.isActive,
      }))
      .catch(setLoadError)
      .finally(() => setLoading(false));
  }, [editing, id]);

  function update(e) {
    const { name, value, type, checked } = e.target;
    const next = { ...form, [name]: type === 'checkbox' ? checked : value };
    if (name === 'name' && !slugTouched) next.slug = slugify(value);
    if (name === 'slug') setSlugTouched(true);
    setForm(next);
  }

  async function onSubmit(e) {
    e.preventDefault();
    const next = {};
    for (const f of ['name', 'slug', 'district', 'shortDescription', 'description']) {
      if (!form[f].trim()) next[f] = 'This field is required.';
    }
    if (form.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug)) next.slug = 'Use lowercase letters, numbers and single hyphens.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    setError(null);
    const payload = { ...form, imageUrl: form.imageUrl.trim() || null, highlights: form.highlights.trim() || null };
    try {
      if (editing) await api.updateDestination(id, payload);
      else await api.createDestination(payload);
      navigate('/admin/destinations');
    } catch (err) {
      setError(err);
      setErrors(err.fieldErrors());
      setSaving(false);
    }
  }

  if (loading) return <Loading />;
  if (loadError) return <ErrorAlert error={loadError} />;

  return (
    <>
      <Link to="/admin/destinations" className="text-xs font-semibold uppercase tracking-wider text-[#00366f] hover:underline">
        ← Destinations
      </Link>
      <h1 className="h1 mt-2">{editing ? 'Edit destination' : 'New destination'}</h1>

      <form onSubmit={onSubmit} className="glass-panel mt-6 grid gap-4 p-6 sm:grid-cols-2" noValidate>
        <div className="sm:col-span-2">{error && <ErrorAlert error={error} />}</div>
        <FormField label="Name" error={errors.name}>
          <input name="name" className="input" maxLength={100} value={form.name} onChange={update} />
        </FormField>
        <FormField label="Slug (used in links)" error={errors.slug}>
          <input name="slug" className="input font-mono" maxLength={100} value={form.slug} onChange={update} />
        </FormField>
        <FormField label="District" error={errors.district}>
          <input name="district" className="input" maxLength={100} value={form.district} onChange={update} />
        </FormField>
        <FormField label="Image URL (optional)" error={errors.imageUrl} hint="e.g. /images/destinations/ella.jpg">
          <input name="imageUrl" className="input" maxLength={255} value={form.imageUrl} onChange={update} />
        </FormField>
        <div className="sm:col-span-2">
          <FormField label="Short description" error={errors.shortDescription} hint="Shown on cards (max 255 characters)">
            <input name="shortDescription" className="input" maxLength={255} value={form.shortDescription} onChange={update} />
          </FormField>
        </div>
        <div className="sm:col-span-2">
          <FormField label="Description" error={errors.description}>
            <textarea name="description" className="input" rows={5} value={form.description} onChange={update} />
          </FormField>
        </div>
        <div className="sm:col-span-2">
          <FormField label="Highlights (one per line, optional)" error={errors.highlights}>
            <textarea name="highlights" className="input" rows={4} value={form.highlights} onChange={update} />
          </FormField>
        </div>
        <label className="flex items-center gap-2.5 text-sm font-medium text-[#00366f]">
          <input type="checkbox" name="isActive" checked={form.isActive} onChange={update} className="h-4 w-4 accent-[#00366f]" />
          Active (visible to customers)
        </label>
        <div className="flex justify-end gap-3 sm:col-span-2">
          <Link to="/admin/destinations" className="btn-outline">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving && <Spinner className="h-4 w-4" />} {editing ? 'Save changes' : 'Create destination'}
          </button>
        </div>
      </form>
    </>
  );
}
