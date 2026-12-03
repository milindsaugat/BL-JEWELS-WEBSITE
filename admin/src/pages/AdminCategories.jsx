import { createPortal } from 'react-dom';
import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Edit,
  CheckCircle,
  XCircle,
  Image as ImageIcon,
  UploadCloud,
  Loader2,
  CheckCircle2,
  ExternalLink,
  Layers,
  Sparkles,
  ArrowUpDown,
  Search,
  Sliders,
  ChevronDown,
  Eye,
  EyeOff,
} from 'lucide-react';
import { categoryService, uploadService, settingService } from '../services/api';

export const AdminCategories = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  // Global Navbar Dropdowns settings
  const [navbarDropdowns, setNavbarDropdowns] = useState({
    all: true,
    gold: true,
    diamond: true,
    silver: true,
    bridal: true,
  });

  const DEFAULT_NAVBAR_VISIBILITY = {
    all: true,
    gold: true,
    diamond: true,
    silver: true,
    bridal: true,
    necklaces: true,
    rings: true,
    earrings: true,
    'bangles-bracelets': true,
    mangalsutra: true,
    'live-rate': true,
    'bank-accounts': true,
    'shagun-gullak': true,
  };

  const [navbarVisibility, setNavbarVisibility] = useState(DEFAULT_NAVBAR_VISIBILITY);

  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    description: '',
    image: '',
    cloudinaryPublicId: '',
    originalFilename: '',
    metals: ['gold', 'diamond', 'silver'],
    featured: true,
    showDropdown: true,
    order: 0,
  });

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const res = await categoryService.getCategories();
      if (res.categories) {
        setCategories(res.categories);
      }
    } catch (err) {
      console.error('Fetch categories error:', err);
      setActionError('Failed to load categories');
    } finally {
      setLoading(false);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await settingService.getSettings();
      if (res?.settings?.navbarDropdowns) {
        setNavbarDropdowns(res.settings.navbarDropdowns);
      }
      if (res?.settings?.navbarVisibility) {
        setNavbarVisibility({
          ...DEFAULT_NAVBAR_VISIBILITY,
          ...res.settings.navbarVisibility,
        });
      }
    } catch (err) {
      // Ignore
    }
  };

  useEffect(() => {
    fetchCategories();
    fetchSettings();
  }, []);

  // Lock body scroll when modal is open to prevent double scrollbars
  useEffect(() => {
    if (showModal) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [showModal]);

  const handleOpenAddModal = () => {
    setEditingCategory(null);
    setUploadError(null);
    setActionError(null);
    setFormData({
      name: '',
      slug: '',
      description: '',
      image: '',
      cloudinaryPublicId: '',
      originalFilename: '',
      metals: ['gold', 'diamond', 'silver'],
      featured: true,
      showDropdown: true,
      order: categories.length + 1,
    });
    setShowModal(true);
  };

  const handleOpenEditModal = (cat) => {
    setEditingCategory(cat);
    setUploadError(null);
    setActionError(null);
    setFormData({
      name: cat.name || '',
      slug: cat.slug || '',
      description: cat.description || '',
      image: cat.image || '',
      cloudinaryPublicId: cat.cloudinaryPublicId || '',
      originalFilename: cat.originalFilename || '',
      metals: cat.metals && cat.metals.length > 0 ? cat.metals : ['gold', 'diamond', 'silver'],
      featured: cat.featured ?? true,
      showDropdown: cat.showDropdown ?? true,
      order: cat.order ?? 0,
    });
    setShowModal(true);
  };

  const handleToggleDropdown = async (cat) => {
    const updatedStatus = cat.showDropdown === false ? true : false;
    setCategories((prev) =>
      prev.map((c) => (c._id === cat._id ? { ...c, showDropdown: updatedStatus } : c))
    );
    try {
      await categoryService.updateCategory(cat._id, { showDropdown: updatedStatus });
      setActionSuccess(`Navbar Dropdown for "${cat.name}" set to ${updatedStatus ? 'Active' : 'Direct Link'}`);
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err) {
      setCategories((prev) =>
        prev.map((c) => (c._id === cat._id ? { ...c, showDropdown: cat.showDropdown } : c))
      );
      setActionError('Failed to update dropdown setting');
    }
  };

  const handleToggleMetalDropdown = async (key) => {
    const updated = {
      ...navbarDropdowns,
      [key]: !navbarDropdowns[key],
    };
    setNavbarDropdowns(updated);
    try {
      await settingService.updateSettings({ navbarDropdowns: updated });
      setActionSuccess(`Navbar Dropdown for ${key.toUpperCase()} updated`);
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err) {
      setNavbarDropdowns(navbarDropdowns);
      setActionError('Failed to update metal dropdown setting');
    }
  };

  const handleToggleNavbarVisibility = async (key, label) => {
    const prev = navbarVisibility;
    const nextValue = navbarVisibility[key] === false;
    const updated = {
      ...navbarVisibility,
      [key]: nextValue,
    };
    setNavbarVisibility(updated);
    try {
      await settingService.updateSettings({ navbarVisibility: updated });
      setActionSuccess(`${label} ${nextValue ? 'shown in' : 'hidden from'} Storefront Navbar`);
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err) {
      setNavbarVisibility(prev);
      setActionError('Failed to update navbar link visibility');
    }
  };

  const handleBulkNavbarVisibility = async (patch, successMessage) => {
    const prev = navbarVisibility;
    const updated = {
      ...navbarVisibility,
      ...patch,
    };
    setNavbarVisibility(updated);
    try {
      await settingService.updateSettings({ navbarVisibility: updated });
      setActionSuccess(successMessage);
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err) {
      setNavbarVisibility(prev);
      setActionError('Failed to update navbar link visibility');
    }
  };

  const handleNameChange = (e) => {
    const val = e.target.value;
    setFormData((prev) => {
      // Auto-generate slug if it hasn't been manually diverged or if creating new
      const autoSlug = val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      return {
        ...prev,
        name: val,
        slug: !editingCategory || prev.slug === '' ? autoSlug : prev.slug,
      };
    });
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    setUploadError(null);
    try {
      // Cloudinary direct upload into bl-jewels/categories folder
      const res = await uploadService.uploadImage(file, 'bl-jewels/categories');
      if (res.success && res.url) {
        setFormData((prev) => ({
          ...prev,
          image: res.url,
          cloudinaryPublicId: res.publicId,
          originalFilename: res.originalName || file.name,
        }));
      } else {
        setUploadError(res.message || 'Upload failed');
      }
    } catch (err) {
      setUploadError(err.response?.data?.message || err.message || 'Cloudinary upload failed');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const finalName = formData.name?.trim() || 'New Category';
    const finalSlug = formData.slug?.trim() || finalName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `cat-${Date.now()}`;
    const cleanData = {
      ...formData,
      name: finalName,
      slug: finalSlug,
    };

    setSaving(true);
    setActionError(null);
    try {
      if (editingCategory) {
        await categoryService.updateCategory(editingCategory._id, cleanData);
        setActionSuccess(`Category "${finalName}" updated successfully`);
        setEditingCategory((prev) => ({ ...prev, ...cleanData }));
      } else {
        const res = await categoryService.createCategory(cleanData);
        setActionSuccess(`Category "${finalName}" created successfully`);
        const created = res?.category || res;
        if (created && created._id) {
          setEditingCategory(created);
        }
      }
      await fetchCategories();
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err) {
      setActionError(err.response?.data?.message || err.message || 'Failed to save category');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat) => {
    const confirmMsg = `Are you sure you want to delete category "${cat.name}"?\nIts Cloudinary cover image will also be automatically removed.`;
    if (!window.confirm(confirmMsg)) return;

    try {
      setDeletingId(cat._id);
      await categoryService.deleteCategory(cat._id);
      setActionSuccess(`Category "${cat.name}" deleted and Cloudinary asset purged`);
      await fetchCategories();
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err) {
      setActionError(err.response?.data?.message || err.message || 'Failed to delete category');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredCategories = categories.filter((c) => {
    const q = searchQuery.toLowerCase();
    return (c.name || '').toLowerCase().includes(q) || (c.slug || '').toLowerCase().includes(q);
  });

  const totalProducts = categories.reduce((sum, c) => sum + (c.productCount || 0), 0);
  const featuredCount = categories.filter((c) => c.featured).length;

  return (
    <div className="space-y-6">
      
      {/* ── Top Header Banner ── */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 text-stone-900 border border-stone-200 relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-[#C9A44A]/15 to-transparent pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#930303]/5 text-[#930303] text-xs font-semibold uppercase tracking-wider mb-2 border border-white/10">
              <Layers className="w-3.5 h-3.5" />
              Collections
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-stone-900">
              Product Categories
            </h1>
            <p className="text-stone-500 text-xs sm:text-sm mt-1 max-w-xl">
              Manage categories, cover images and where they appear in your store.
            </p>
          </div>
          <button
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#930303] hover:bg-[#7A0303] text-white font-bold text-xs rounded-xl shadow transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Category</span>
          </button>
        </div>
      </div>

      {/* ── Notification Banners ── */}
      {actionSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-medium">{actionSuccess}</span>
          </div>
          <button onClick={() => setActionSuccess(null)} className="text-emerald-600 hover:text-emerald-900 font-bold">×</button>
        </div>
      )}

      {actionError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-medium">{actionError}</span>
          </div>
          <button onClick={() => setActionError(null)} className="text-rose-600 hover:text-rose-900 font-bold">×</button>
        </div>
      )}

      {/* ── KPI Summary Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-xs">
          <span className="text-xs text-stone-500 font-medium">Total Categories</span>
          <p className="text-2xl font-bold font-body text-stone-900 mt-1">{categories.length}</p>
          <span className="text-[10px] text-stone-400">Live in catalog</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-xs">
          <span className="text-xs text-stone-500 font-medium">Featured in Slider</span>
          <p className="text-2xl font-bold font-body text-[#930303] mt-1">{featuredCount}</p>
          <span className="text-[10px] text-stone-400">Active on homepage</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-xs">
          <span className="text-xs text-stone-500 font-medium">Total Designs</span>
          <p className="text-2xl font-bold font-body text-stone-900 mt-1">{totalProducts}</p>
          <span className="text-[10px] text-stone-400">Products assigned</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-xs">
          <span className="text-xs text-stone-500 font-medium">Cloudinary CDN</span>
          <p className="text-base font-bold font-body text-emerald-700 mt-2 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            Synced & Optimized
          </p>
          <span className="text-[10px] text-stone-400">Folder: bl-jewels/categories</span>
        </div>
      </div>

      {/* ── Navbar Dropdowns Quick Control Center ── */}
      <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-3">
          <div>
            <h3 className="font-display font-bold text-sm text-stone-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#930303]" />
              <span>Navbar Dropdown Control Center</span>
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Control which collections and jewellery categories open a full-width live dropdown in the storefront navigation.
            </p>
          </div>
          <span className="text-[11px] text-stone-400">
            Realtime sync with Storefront Navbar
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <span className="text-xs font-semibold text-stone-700">Collection Dropdowns:</span>
          {[
            { key: 'all', label: 'All Collections' },
            { key: 'gold', label: 'Gold Jewellery' },
            { key: 'diamond', label: 'Diamond Jewellery' },
            { key: 'silver', label: 'Silver Jewellery' },
            { key: 'bridal', label: 'Bridal Heritage' },
          ].map((item) => {
            const isActive = navbarDropdowns[item.key] !== false;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleToggleMetalDropdown(item.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#930303]/10 text-[#930303] border border-[#930303]/30 hover:bg-[#930303]/20'
                    : 'bg-stone-100 text-stone-500 border border-stone-200 hover:bg-stone-200'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-[#930303]' : 'bg-stone-400'}`} />
                <span>{item.label}: {isActive ? 'Dropdown ON' : 'Direct Link'}</span>
              </button>
            );
          })}
        </div>

        {/* ── Navbar Links Visibility (Show / Hide in Storefront Strip) ── */}
        <div className="pt-3 border-t border-stone-100 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="font-display font-bold text-xs uppercase tracking-wider text-stone-800 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[#930303]" />
                <span>Navbar Link Visibility (Show / Hide)</span>
              </h4>
              <p className="text-[11px] text-stone-500 mt-0.5">
                Toggle links OFF to hide them from the storefront Navbar so space stays clean for other links. Collection pages stay live and accessible.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  handleBulkNavbarVisibility(
                    {
                      bridal: false,
                      necklaces: false,
                      rings: false,
                      earrings: false,
                      'bangles-bracelets': false,
                      mangalsutra: false,
                    },
                    '6 Category links hidden from Storefront Navbar'
                  )
                }
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-stone-100 text-stone-700 border border-stone-200 hover:bg-stone-200 transition-colors cursor-pointer"
              >
                Hide 6 Category Links
              </button>
              <button
                type="button"
                onClick={() =>
                  handleBulkNavbarVisibility(
                    DEFAULT_NAVBAR_VISIBILITY,
                    'All Navbar links are now visible'
                  )
                }
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#930303]/10 text-[#930303] border border-[#930303]/25 hover:bg-[#930303]/20 transition-colors cursor-pointer"
              >
                Show All Links
              </button>
            </div>
          </div>

          {/* 6 Collection Links */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-stone-700 mr-1">Collection Links:</span>
            {[
              { key: 'bridal', label: 'Bridal Heritage' },
              { key: 'necklaces', label: 'Necklaces' },
              { key: 'rings', label: 'Rings' },
              { key: 'earrings', label: 'Earrings' },
              { key: 'bangles-bracelets', label: 'Bangles & Kadas' },
              { key: 'mangalsutra', label: 'Mangalsutras' },
            ].map((item) => {
              const isVisible = navbarVisibility[item.key] !== false;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleToggleNavbarVisibility(item.key, item.label)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                    isVisible
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                      : 'bg-stone-100 text-stone-500 border-stone-200 hover:bg-stone-200'
                  }`}
                >
                  {isVisible ? (
                    <Eye className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-stone-400" />
                  )}
                  <span>{item.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                      isVisible ? 'bg-emerald-600 text-white' : 'bg-stone-300 text-stone-700'
                    }`}
                  >
                    {isVisible ? 'ON' : 'HIDE'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Core & Utility Links */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-stone-700 mr-1">Primary &amp; Utility Links:</span>
            {[
              { key: 'all', label: 'All Jewellery' },
              { key: 'gold', label: 'Gold' },
              { key: 'diamond', label: 'Diamond' },
              { key: 'silver', label: 'Silver' },
              { key: 'live-rate', label: 'Live Rate' },
              { key: 'bank-accounts', label: 'Bank & QR' },
              { key: 'shagun-gullak', label: 'Shagun Gullak' },
            ].map((item) => {
              const isVisible = navbarVisibility[item.key] !== false;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleToggleNavbarVisibility(item.key, item.label)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
                    isVisible
                      ? 'bg-stone-50 text-stone-800 border-stone-200 hover:bg-stone-100'
                      : 'bg-stone-100 text-stone-400 border-stone-200 line-through hover:bg-stone-200'
                  }`}
                >
                  {isVisible ? (
                    <Eye className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <EyeOff className="w-3 h-3 text-stone-400" />
                  )}
                  <span>{item.label}</span>
                  <span className="text-[10px] font-bold uppercase">
                    ({isVisible ? 'ON' : 'OFF'})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Search & Filter Bar ── */}
      <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search categories by name or slug..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#930303]"
          />
        </div>
        <span className="text-xs text-stone-500 self-end sm:self-auto">
          Showing {filteredCategories.length} of {categories.length} categories
        </span>
      </div>

      {/* ── Categories Table ── */}
      <div className="bg-white rounded-xl border border-stone-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-stone-500 text-xs flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#930303]" />
            <span>Loading categories...</span>
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="p-12 text-center text-stone-500 text-xs">
            <Layers className="w-10 h-10 text-stone-300 mx-auto mb-2" />
            <p className="font-semibold text-stone-700">No categories found</p>
            <p className="text-stone-400 mt-1">Click "Add New Category" above to create your first category.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-stone-600 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Cover Image</th>
                  <th className="py-3 px-4">Category Name</th>
                  <th className="py-3 px-4">Slug</th>
                  <th className="py-3 px-4">Designs</th>
                  <th className="py-3 px-4">Featured</th>
                  <th className="py-3 px-4">Navbar Dropdown</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredCategories.map((cat) => (
                  <tr key={cat._id} className="hover:bg-stone-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-body font-semibold text-stone-700">
                      <span className="w-6 h-6 rounded-md bg-stone-100 border border-stone-200 flex items-center justify-center text-xs">
                        {cat.order ?? 0}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="w-14 h-14 rounded-lg bg-stone-100 border border-stone-200 overflow-hidden relative group">
                        {cat.image ? (
                          <img
                            src={cat.image}
                            alt={cat.name}
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-stone-300">
                            <ImageIcon className="w-6 h-6" />
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-stone-900 text-sm block">
                        {cat.name}
                      </span>
                      {cat.description && (
                        <span className="text-[11px] text-stone-500 line-clamp-1 max-w-xs mt-0.5">
                          {cat.description}
                        </span>
                      )}
                      <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                        {(cat.metals || ['gold', 'diamond', 'silver']).map((m) => (
                          <span
                            key={m}
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                              m === 'gold'
                                ? 'bg-amber-100 text-amber-900'
                                : m === 'diamond'
                                ? 'bg-sky-100 text-sky-900'
                                : 'bg-slate-100 text-slate-800'
                            }`}
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <code className="px-2 py-0.5 rounded bg-stone-100 text-stone-700 font-mono text-[11px] border border-stone-200">
                        /{cat.slug}
                      </code>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 font-body font-semibold text-xs border border-amber-200">
                        {cat.productCount ?? 0} Designs
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {cat.featured ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium text-[11px] border border-emerald-200">
                          <CheckCircle className="w-3 h-3 text-emerald-600" />
                          Active Slider
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-500 font-medium text-[11px]">
                          Hidden
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => handleToggleDropdown(cat)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                          cat.showDropdown !== false
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100 shadow-2xs'
                            : 'bg-stone-100 text-stone-500 border border-stone-300 hover:bg-stone-200'
                        }`}
                        title="Click to toggle: Show Dropdown with Articles vs Direct Link"
                      >
                        <span className={`w-2 h-2 rounded-full ${cat.showDropdown !== false ? 'bg-emerald-500' : 'bg-stone-400'}`} />
                        <span>{cat.showDropdown !== false ? 'Dropdown ON' : 'Direct Link'}</span>
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <a
                          href={`${import.meta.env.VITE_STOREFRONT_URL || 'http://localhost:5173'}/collections/${cat.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg text-stone-400 hover:text-[#930303] hover:bg-stone-100 transition-colors"
                          title="View on Storefront"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                        <button
                          onClick={() => handleOpenEditModal(cat)}
                          className="p-1.5 rounded-lg text-stone-600 hover:text-[#930303] hover:bg-stone-100 transition-colors"
                          title="Edit Category"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(cat)}
                          disabled={deletingId === cat._id}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Delete Category"
                        >
                          {deletingId === cat._id ? (
                            <Loader2 className="w-4 h-4 animate-spin text-rose-600" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Add / Edit Modal ── */}
      {showModal && createPortal(
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div role="dialog" aria-modal="true" aria-labelledby="category-dialog-title" className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] my-auto flex flex-col overflow-hidden shadow-2xl border border-stone-200 animate-in fade-in zoom-in-95 duration-150">
            
            <div className="shrink-0 flex items-center justify-between px-5 py-3.5 border-b border-stone-200 bg-white">
              <h2 id="category-dialog-title" className="text-sm font-bold text-stone-900">
                {editingCategory ? `Edit Category: ${editingCategory.name}` : 'Create New Category'}
              </h2>
              <button
                aria-label="Close category editor"
                autoFocus
                onClick={() => setShowModal(false)}
                className="w-7 h-7 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 flex items-center justify-center text-base leading-none transition-colors"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-3.5 p-4 sm:p-5 text-xs font-body">
              
              {/* Name & Slug */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Category Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Mangalsutras, Solitaire Rings"
                    value={formData.name}
                    onChange={handleNameChange}
                    className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#930303]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    URL Slug <span className="text-stone-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. mangalsutras (auto-generated)"
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg font-mono focus:outline-none focus:ring-1 focus:ring-[#930303]"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Tagline / Description
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Auspicious 22K gold sacred bonds crafted with eternal devotion"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#930303]"
                />
              </div>

              {/* Image Upload directly to Cloudinary */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-stone-700">
                  Category Cover Image (Cloudinary CDN)
                </label>
                
                <div className="border-2 border-dashed border-stone-300 hover:border-[#930303] rounded-xl p-4 text-center cursor-pointer bg-stone-50 hover:bg-white transition-colors relative">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    disabled={uploadingImage}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                  
                  {uploadingImage ? (
                    <div className="flex flex-col items-center justify-center gap-2 py-2">
                      <Loader2 className="w-6 h-6 animate-spin text-[#930303]" />
                      <span className="text-xs font-medium text-stone-600">Uploading to Cloudinary CDN...</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-1.5 py-1">
                      <UploadCloud className="w-7 h-7 text-stone-400" />
                      <span className="text-xs font-semibold text-stone-700">
                        Click or drag image file from computer
                      </span>
                      <span className="text-[11px] text-stone-400">
                        PNG, JPG, WEBP • Original filename preserved on Cloudinary
                      </span>
                    </div>
                  )}
                </div>

                {uploadError && (
                  <p className="text-xs text-rose-600 font-medium">{uploadError}</p>
                )}

                {/* Preview Thumbnail */}
                {formData.image && (
                  <div className="flex items-center gap-3 p-3 bg-stone-50 border border-stone-200 rounded-xl justify-between">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <img
                        src={formData.image}
                        alt="Category Preview"
                        className="w-14 h-14 rounded-lg object-cover border border-stone-300 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-stone-900 truncate">
                          {formData.originalFilename || 'Category Cover Image'}
                        </p>
                        <p className="text-[10px] text-emerald-700 font-medium">
                          ✓ Stored on Cloudinary CDN
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, image: '', cloudinaryPublicId: '', originalFilename: '' })}
                      className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold rounded-lg text-xs flex items-center gap-1.5 border border-rose-200 transition-colors cursor-pointer shrink-0"
                      title="Remove category cover"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                )}

                {/* Fallback image URL */}
                <div className="pt-1">
                  <input
                    type="url"
                    placeholder="Or paste custom direct image URL (Unsplash, CDN, etc.)"
                    value={formData.image}
                    onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-stone-200 rounded-lg text-stone-700 bg-stone-50"
                  />
                </div>
              </div>

              {/* Metal Tabs Availability */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Metal Tabs Availability (Where this category appears in storefront slider)
                </label>
                <div className="flex flex-wrap items-center gap-4 p-3 bg-stone-50 border border-stone-200 rounded-xl">
                  {[
                    { id: 'gold', label: 'Gold Jewellery' },
                    { id: 'diamond', label: 'Diamond Jewellery' },
                    { id: 'silver', label: 'Silver Jewellery' },
                  ].map((m) => {
                    const isChecked = (formData.metals || ['gold', 'diamond', 'silver']).includes(m.id);
                    return (
                      <label key={m.id} className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            const cur = formData.metals || ['gold', 'diamond', 'silver'];
                            const updated = e.target.checked
                              ? [...cur, m.id]
                              : cur.filter((x) => x !== m.id);
                            setFormData({ ...formData, metals: updated });
                          }}
                          className="w-4 h-4 text-[#930303] rounded border-stone-300 focus:ring-[#930303]"
                        />
                        <span>{m.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Order & Featured Toggle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Display Order (Numeric)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.order}
                    onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg font-body font-semibold focus:outline-none focus:ring-1 focus:ring-[#930303]"
                  />
                  <span className="text-[10px] text-stone-400">Lower numbers appear first</span>
                </div>

                <div className="flex items-center gap-2 pt-5">
                  <input
                    type="checkbox"
                    id="featuredCheckbox"
                    checked={formData.featured}
                    onChange={(e) => setFormData({ ...formData, featured: e.target.checked })}
                    className="w-4 h-4 text-[#930303] rounded border-stone-300 focus:ring-[#930303] cursor-pointer"
                  />
                  <label htmlFor="featuredCheckbox" className="text-xs font-semibold text-stone-700 cursor-pointer">
                    Show in Homepage Category Slider
                  </label>
                </div>
              </div>

              {/* Show in Navbar Dropdown Checkbox */}
              <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200/80">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    id="showDropdownCheckbox"
                    checked={formData.showDropdown ?? true}
                    onChange={(e) => setFormData({ ...formData, showDropdown: e.target.checked })}
                    className="w-4 h-4 mt-0.5 text-[#930303] rounded border-stone-300 focus:ring-[#930303] cursor-pointer shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-bold text-stone-900 block">
                      Show Navbar Dropdown (Articles Preview on Hover)
                    </span>
                    <span className="text-[11px] text-stone-600 block mt-0.5 leading-relaxed">
                      Enabled: Hovering over this category in the navbar opens a dropdown preview of its products. Disabled: Navigates directly to the category page.
                    </span>
                  </div>
                </label>
              </div>

              {/* Modal Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-4 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImage}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#930303] hover:bg-[#7A0303] rounded-xl shadow-sm transition-colors flex items-center gap-1.5 disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingCategory ? 'Update Category' : 'Create Category'}</span>
                </button>
              </div>

            </form>

          </div>
        </div>, document.body
      )}

    </div>
  );
};

export default AdminCategories;

