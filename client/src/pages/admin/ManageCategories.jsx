import { useState, useEffect } from 'react';
import api from '../../api/axios';
import PageHeader from '../../components/PageHeader';
import Modal from '../../components/Modal';
import Spinner from '../../components/Spinner';
import { DEPARTMENTS } from '../../lib/constants';

const COMMON_ICONS = ['🔌', '💡', '🌐', '🚰', '❄️', '🪑', '🧹', '🖥️', '📱', '🔑', '🪟', '🔨'];

export default function ManageCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [isEditing, setIsEditing] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    icon: '🛠️',
    department: '',
    defaultPriority: 'medium',
    isActive: true,
  });

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      setError(null);
      const { data } = await api.get('/categories');
      setCategories(data.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load categories');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      slug: '',
      icon: '🛠️',
      department: '',
      defaultPriority: 'medium',
      isActive: true,
    });
    setIsEditing(null);
  };

  const openCreate = () => {
    resetForm();
    setShowModal(true);
  };

  const openEdit = (cat) => {
    setFormData({
      name: cat.name,
      slug: cat.slug,
      icon: cat.icon,
      department: cat.department || '',
      defaultPriority: cat.defaultPriority || 'medium',
      isActive: cat.isActive !== false,
    });
    setIsEditing(cat._id);
    setShowModal(true);
  };

  const generateSlug = (name) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  };

  const handleNameChange = (e) => {
    const name = e.target.value;
    setFormData({
      ...formData,
      name,
      slug: formData.slug || generateSlug(name),
    });
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      setError('Category name is required');
      return;
    }
    if (!formData.slug.trim()) {
      setError('Slug is required');
      return;
    }

    try {
      setLoading(true);
      if (isEditing) {
        await api.put(`/categories/${isEditing}`, formData);
      } else {
        await api.post('/categories', formData);
      }
      await fetchCategories();
      setShowModal(false);
      resetForm();
    } catch (err) {
      setError(err.message || 'Failed to save category');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure? This cannot be undone.')) return;
    try {
      await api.delete(`/categories/${id}`);
      await fetchCategories();
    } catch (err) {
      setError(err.message || 'Failed to delete category');
    }
  };

  return (
    <>
      <PageHeader
        title="Manage Categories"
        subtitle="Create and configure complaint categories."
      >
        <button className="btn btn-primary btn-sm" onClick={openCreate}>
          + New category
        </button>
      </PageHeader>

      {error && <p className="field-error mb-4">{error}</p>}

      {loading && !showModal ? (
        <div className="flex justify-center py-12">
          <Spinner label="Loading categories" />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <div key={cat._id} className="card card-pad">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-2xl" aria-hidden="true">
                    {cat.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{cat.name}</p>
                    <p className="text-xs text-[color:var(--text-muted)] truncate">{cat.slug}</p>
                  </div>
                </div>
              </div>

              <dl className="mt-3 space-y-2 text-sm">
                {cat.department && (
                  <div className="flex justify-between">
                    <dt className="text-[color:var(--text-muted)]">Department:</dt>
                    <dd className="font-medium">{cat.department}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-[color:var(--text-muted)]">Default priority:</dt>
                  <dd className="font-medium capitalize">{cat.defaultPriority}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[color:var(--text-muted)]">Status:</dt>
                  <dd className={`font-medium ${cat.isActive ? 'text-green-600' : 'text-gray-400'}`}>
                    {cat.isActive ? 'Active' : 'Inactive'}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex gap-2 border-t border-[color:var(--hairline)] pt-4">
                <button
                  className="btn btn-sm btn-ghost flex-1"
                  onClick={() => openEdit(cat)}
                >
                  Edit
                </button>
                <button
                  className="btn btn-sm btn-ghost text-red-600"
                  onClick={() => handleDelete(cat._id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        title={isEditing ? 'Edit Category' : 'Create Category'}
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          resetForm();
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
          className="space-y-4"
        >
          <div>
            <label className="label">Category name *</label>
            <input
              type="text"
              className="input"
              value={formData.name}
              onChange={handleNameChange}
              placeholder="e.g., Electricity, Internet"
              required
            />
          </div>

          <div>
            <label className="label">Slug (URL-safe) *</label>
            <input
              type="text"
              className="input"
              value={formData.slug}
              onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
              placeholder="e.g., electricity"
              required
            />
            <p className="mt-1 text-xs text-[color:var(--text-muted)]">
              Auto-generated from name, editable.
            </p>
          </div>

          <div>
            <label className="label">Icon</label>
            <div className="grid grid-cols-6 gap-2">
              {COMMON_ICONS.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  onClick={() => setFormData({ ...formData, icon })}
                  className={`py-2 text-2xl transition ${
                    formData.icon === icon
                      ? 'rounded-lg bg-[color:var(--accent)] text-white'
                      : 'hover:bg-[color:var(--surface-2)]'
                  }`}
                  aria-pressed={formData.icon === icon}
                >
                  {icon}
                </button>
              ))}
            </div>
            <input
              type="text"
              className="input mt-2"
              value={formData.icon}
              onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
              placeholder="Or paste any emoji"
            />
          </div>

          <div>
            <label className="label">Department (optional)</label>
            <select
              className="input"
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
            >
              <option value="">Any department</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-[color:var(--text-muted)]">
              If set, only staff in this department can be assigned.
            </p>
          </div>

          <div>
            <label className="label">Default priority</label>
            <select
              className="input"
              value={formData.defaultPriority}
              onChange={(e) =>
                setFormData({ ...formData, defaultPriority: e.target.value })
              }
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={formData.isActive}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              className="checkbox"
            />
            <span className="text-sm">Active (users can select this category)</span>
          </label>

          <div className="flex gap-3 border-t border-[color:var(--hairline)] pt-4">
            <button
              type="button"
              className="btn btn-ghost flex-1"
              onClick={() => {
                setShowModal(false);
                resetForm();
              }}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary flex-1" disabled={loading}>
              {loading ? <Spinner size={14} /> : null}
              {isEditing ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
