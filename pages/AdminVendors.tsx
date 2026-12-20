import React, { useEffect, useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Camera, Star } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/mockDatabase';
import { postApi } from '../services/apiFetch';
import { UserRole, Vendor, MenuItem, TrafficLevel } from '../types';
import { PageLoading } from '../components/ui/LoadingSpinner';
import ImageUpload from '../components/ui/ImageUpload';
import { deleteImage } from '../utils/uploadImage';
import { webUrl } from '../utils/safeUrl';
import Modal from '../components/ui/Modal';
import ConfirmationModal from '../components/ui/ConfirmationModal';
import { Area, Choice, Field } from '../components/ui/Field';
import Picker from '../components/ui/Picker';
import { getEffectiveTrafficConfig } from '../utils/vendorStatus';
import { place, rs } from '../utils/format';
import { notify } from '../utils/notify';

const CROWD: [TrafficLevel, string][] = [['low', 'Quiet'], ['moderate', 'Steady'], ['high', 'Busy'], ['very_busy', 'Packed']];
const TWO_HOURS = 2 * 60 * 60 * 1000;

const priceText = (item: MenuItem) => {
  const sizes = ([['S', item.small_price], ['M', item.medium_price], ['L', item.large_price], ['XL', item.xl_price]] as const).filter(([, n]) => n != null);
  return sizes.length ? sizes.map(([k, n]) => `${k} ${rs(n)}`).join(', ') : rs(item.price);
};

const AdminVendors: React.FC = () => {
  const { user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);

  // Create/Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentVendor, setCurrentVendor] = useState<Partial<Vendor>>({});
  const [isEditing, setIsEditing] = useState(false);
  // Pictures the vendor had when the editor opened, to clean up the ones replaced or removed on save
  const savedPictures = useRef<string[]>([]);

  // Delete Confirmation State
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Menu Management State
  const [isMenuModalOpen, setIsMenuModalOpen] = useState(false);
  const [selectedVendorForMenu, setSelectedVendorForMenu] = useState<Vendor | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [newMenuItemName, setNewMenuItemName] = useState('');
  const [newMenuItemPrice, setNewMenuItemPrice] = useState('');
  const [newMenuItemCategory, setNewMenuItemCategory] = useState('');
  const [addingMenuItem, setAddingMenuItem] = useState(false);

  // Size variant mode for add menu item
  const [hasSizeVariants, setHasSizeVariants] = useState(false);
  const [smallPrice, setSmallPrice] = useState('');
  const [mediumPrice, setMediumPrice] = useState('');
  const [largePrice, setLargePrice] = useState('');
  const [xlPrice, setXlPrice] = useState('');

  // Edit Menu Item State
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editHasSizes, setEditHasSizes] = useState(false);
  const [editSmallPrice, setEditSmallPrice] = useState('');
  const [editMediumPrice, setEditMediumPrice] = useState('');
  const [editLargePrice, setEditLargePrice] = useState('');
  const [editXlPrice, setEditXlPrice] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Menu Scanning State
  const [isScanning, setIsScanning] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.role !== UserRole.ADMIN) {
      navigate('/');
      return;
    }
    fetchVendors();
  }, [user, authLoading, navigate]);

  const fetchVendors = async () => {
    const res = await api.vendors.getAll();
    if (res.success && res.data) {
      setVendors(res.data);
      queryClient.setQueryData(['vendors'], res.data); // keep the public pages in step
    } else {
      notify.bad(res.message);
    }
    setLoading(false);
  };

  const openMenuModal = async (vendor: Vendor) => {
    setSelectedVendorForMenu(vendor);
    const res = await api.vendors.getMenuItems(vendor.id);
    if (res.success && res.data) {
      setMenuItems(res.data);
    }
    setIsMenuModalOpen(true);
  };

  const handleAddMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVendorForMenu || !newMenuItemName) return;

    if (!hasSizeVariants && !newMenuItemPrice) {
      notify.bad('Add a price.');
      return;
    }
    if (hasSizeVariants && !smallPrice && !mediumPrice && !largePrice && !xlPrice) {
      notify.bad('Add a price for at least one size.');
      return;
    }

    setAddingMenuItem(true);
    const res = await api.vendors.addMenuItem(
      selectedVendorForMenu.id,
      newMenuItemName,
      hasSizeVariants ? 0 : parseFloat(newMenuItemPrice),
      newMenuItemCategory || undefined,
      hasSizeVariants ? {
        small_price: smallPrice ? parseFloat(smallPrice) : undefined,
        medium_price: mediumPrice ? parseFloat(mediumPrice) : undefined,
        large_price: largePrice ? parseFloat(largePrice) : undefined,
        xl_price: xlPrice ? parseFloat(xlPrice) : undefined,
      } : undefined
    );

    if (res.success && res.data) {
      setMenuItems([...menuItems, res.data]);
      setNewMenuItemName('');
      setNewMenuItemPrice('');
      setNewMenuItemCategory('');
      setSmallPrice('');
      setMediumPrice('');
      setLargePrice('');
      setXlPrice('');
      setHasSizeVariants(false);
    } else {
      notify.bad(res.message);
    }
    setAddingMenuItem(false);
  };

  const readFileAsBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  };

  const handleScanMenu = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !selectedVendorForMenu) return;

    const imageFiles = [...files].filter(f => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      notify.bad('Pick at least one picture.');
      return;
    }

    setIsScanning(true);

    try {
      let totalAdded = 0;

      for (let fi = 0; fi < imageFiles.length; fi++) {
        const file = imageFiles[fi];

        try {
          const base64String = await readFileAsBase64(file);

          const response = await postApi('/api/scan-menu', { imageBase64: base64String, mimeType: file.type });

          const data = await response.json();

          if (data.success && data.items) {
            const addedItems: MenuItem[] = [];
            for (const item of data.items) {
              const hasSmall = item.small_price != null;
              const hasMedium = item.medium_price != null;
              const hasLarge = item.large_price != null;
              const hasSizes = hasSmall || hasMedium || hasLarge;

              const res = await api.vendors.addMenuItem(
                selectedVendorForMenu.id,
                item.name,
                hasSizes ? 0 : (item.price || 0),
                item.category,
                hasSizes ? {
                  small_price: hasSmall ? item.small_price : undefined,
                  medium_price: hasMedium ? item.medium_price : undefined,
                  large_price: hasLarge ? item.large_price : undefined
                } : undefined
              );
              if (res.success && res.data) {
                addedItems.push(res.data);
              }
            }
            setMenuItems(prev => [...prev, ...addedItems]);
            totalAdded += addedItems.length;
          } else {
            console.error(`Scan failed for image ${fi + 1}:`, data);
          }
        } catch (error) {
          console.error(`Error scanning image ${fi + 1}:`, error);
        }
      }

      if (totalAdded > 0) {
        notify.ok(`Added ${totalAdded} menu items from ${imageFiles.length} ${imageFiles.length === 1 ? 'photo' : 'photos'}.`);
      } else {
        notify.bad('No items could be read from those photos. Try a sharper, straight-on picture.');
      }
    } catch (error) {
      console.error('File processing error:', error);
      notify.bad('Those photos couldn’t be read. Please try again.');
    } finally {
      setIsScanning(false);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDeleteMenuItem = async (itemId: string) => {
    const res = await api.vendors.deleteMenuItem(itemId);
    if (res.success) {
      setMenuItems(menuItems.filter(item => item.id !== itemId));
    } else {
      notify.bad(res.message);
    }
  };

  const startEditItem = (item: MenuItem) => {
    setEditingItemId(item.id);
    setEditName(item.name);
    setEditCategory(item.category || '');
    const hasSmall = item.small_price != null;
    const hasMedium = item.medium_price != null;
    const hasLarge = item.large_price != null;
    const hasXl = item.xl_price != null;
    const hasSizes = hasSmall || hasMedium || hasLarge || hasXl;

    setEditHasSizes(hasSizes);
    if (hasSizes) {
      setEditPrice('');
      setEditSmallPrice(item.small_price?.toString() || '');
      setEditMediumPrice(item.medium_price?.toString() || '');
      setEditLargePrice(item.large_price?.toString() || '');
      setEditXlPrice(item.xl_price?.toString() || '');
    } else {
      setEditPrice(item.price?.toString() || '');
      setEditSmallPrice('');
      setEditMediumPrice('');
      setEditLargePrice('');
      setEditXlPrice('');
    }
  };

  const cancelEdit = () => {
    setEditingItemId(null);
    setEditName('');
    setEditCategory('');
    setEditPrice('');
    setEditHasSizes(false);
    setEditSmallPrice('');
    setEditMediumPrice('');
    setEditLargePrice('');
    setEditXlPrice('');
  };

  const handleSaveEdit = async () => {
    if (!editingItemId || !selectedVendorForMenu) return;

    if (!editName.trim()) {
      notify.bad('Give the item a name.');
      return;
    }
    if (!editHasSizes && !editPrice) {
      notify.bad('Add a price.');
      return;
    }
    if (editHasSizes && !editSmallPrice && !editMediumPrice && !editLargePrice && !editXlPrice) {
      notify.bad('Add a price for at least one size.');
      return;
    }

    setSavingEdit(true);

    const updatedItem: MenuItem = {
      id: editingItemId,
      vendor_id: selectedVendorForMenu.id,
      name: editName.trim(),
      category: editCategory.trim() || undefined,
      price: editHasSizes ? 0 : parseFloat(editPrice),
      is_active: true,
      small_price: editHasSizes && editSmallPrice ? parseFloat(editSmallPrice) : undefined,
      medium_price: editHasSizes && editMediumPrice ? parseFloat(editMediumPrice) : undefined,
      large_price: editHasSizes && editLargePrice ? parseFloat(editLargePrice) : undefined,
      xl_price: editHasSizes && editXlPrice ? parseFloat(editXlPrice) : undefined,
    };

    const res = await api.vendors.updateMenuItem(updatedItem);
    if (res.success && res.data) {
      setMenuItems(menuItems.map(item => item.id === editingItemId ? res.data! : item));
      cancelEdit();
    } else {
      notify.bad(res.message);
    }
    setSavingEdit(false);
  };

  const handleToggleRecommended = async (item: MenuItem) => {
    const res = await api.vendors.setRecommendedItem(item.vendor_id, item.id);
    if (res.success) {
      setMenuItems(menuItems.map(i => {
        if (i.id === item.id) return { ...i, is_recommended: !i.is_recommended };
        if (!item.is_recommended) return { ...i, is_recommended: false };
        return i;
      }));
    } else {
      notify.bad(res.message);
    }
  };

  /** Save a quick change from the table, and put it back if the save fails */
  const quickSave = async (vendor: Vendor, updates: Partial<Vendor>, done: string) => {
    const merge = (v: Vendor, u: Partial<Vendor>) => v.id === vendor.id ? { ...v, ...u } : v;
    setVendors(prev => prev.map(v => merge(v, updates)));
    const res = await api.admin.vendors.update(vendor.id, updates);
    if (res.success) {
      notify.ok(done);
      queryClient.invalidateQueries({ queryKey: ['vendors'] });
    } else {
      setVendors(prev => prev.map(v => v.id === vendor.id ? vendor : v));
      notify.bad(res.message);
    }
  };

  const setTraffic = (vendor: Vendor, level: string) => {
    if (!level) return quickSave(vendor, { traffic_level: null, traffic_level_expires_at: null } as any, `${vendor.name} is back to its usual level.`);
    const word = CROWD.find(c => c[0] === level)?.[1].toLowerCase();
    return quickSave(vendor, { traffic_level: level as TrafficLevel, traffic_level_expires_at: new Date(Date.now() + TWO_HOURS).toISOString() }, `${vendor.name} is marked ${word} for the next 2 hours.`);
  };

  const promptDelete = (id: string) => {
    setDeleteId(id);
  };

  const executeDelete = async () => {
    if (!deleteId) return;
    const res = await api.admin.vendors.delete(deleteId);
    setDeleteId(null);
    if (res.success) { setIsModalOpen(false); notify.ok('Vendor deleted.'); } else notify.bad(res.message);
    fetchVendors();
  };

  const openAddModal = () => {
    savedPictures.current = [];
    const nextSortOrder = vendors.length > 0
      ? Math.max(...vendors.map(v => v.sort_order || 0)) + 1
      : 1;
    setCurrentVendor({
      name: '', description: '', location: '', cuisine: '',
      origin_tag: 'North', rush_level: 'mid',
      logo_url: '',
      menu_image_urls: [],
      contact_number: '',
      maps_url: '',
      popularity_score: 80, is_active: true,
      sort_order: nextSortOrder, is_featured: false
    });
    setIsEditing(false);
    setIsModalOpen(true);
  };

  const openEditModal = (vendor: Vendor) => {
    savedPictures.current = [vendor.logo_url || '', ...(vendor.menu_image_urls || [])].filter(Boolean);
    setCurrentVendor(vendor);
    setIsEditing(true);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentVendor.name?.trim() || !place(currentVendor.location)) { notify.bad('A stall needs a name and a place.'); return; }
    if (currentVendor.maps_url?.trim() && !webUrl(currentVendor.maps_url)) { notify.bad('The map link has to start with https://'); return; }

    // Stray spaces used to create two versions of the same place
    const tidy = { ...currentVendor, name: currentVendor.name.trim(), location: place(currentVendor.location) };
    // These two are worked out from reviews when vendors load. They aren't edited here.
    delete tidy.popularity_score; delete tidy.rating_avg; delete tidy.rating_count;
    const res = isEditing && currentVendor.id
      ? await api.admin.vendors.update(currentVendor.id, tidy)
      : await api.admin.vendors.create({ ...tidy, popularity_score: 80 } as Omit<Vendor, 'id' | 'created_at'>);
    if (!res.success) { notify.bad(res.message); return; }
    // Pictures that were replaced or removed are deleted only now that the change is saved
    const kept = new Set([tidy.logo_url, ...(tidy.menu_image_urls || [])]);
    savedPictures.current.filter(url => !kept.has(url)).forEach(deleteImage);
    notify.ok(isEditing ? 'Vendor saved.' : 'Vendor added.');
    setIsModalOpen(false);
    fetchVendors();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    setCurrentVendor(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : (type === 'number' ? (value === '' ? undefined : parseFloat(value)) : value)
    }));
  };

  if (loading) return <PageLoading message="Loading vendors…" />;

  const places = [...new Set(vendors.map(v => place(v.location)).filter(Boolean))].sort();
  const menuGroupNames = [...new Set(menuItems.map(i => i.category).filter(Boolean))] as string[];
  const images = currentVendor.menu_image_urls || [];
  const setImages = (menu_image_urls: string[]) => setCurrentVendor(v => ({ ...v, menu_image_urls }));

  return (
    <>
      <div className="row thead"><h2 className="mid">Vendors</h2><button className="btn" onClick={openAddModal}>Add a vendor</button></div>
      <div className="scroller">
        <table>
          <thead>
            <tr>
              <th scope="col">Name</th><th scope="col" className="hide">Place</th><th scope="col" className="r hide">Average meal</th>
              <th scope="col" className="hide">Traffic</th><th scope="col">Open</th><th scope="col">Listed</th><th scope="col"><span className="vh">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {vendors.map(vendor => {
              const live = getEffectiveTrafficConfig(vendor);
              const usual = CROWD.find(c => c[0] === getEffectiveTrafficConfig({ ...vendor, traffic_level: undefined }).key)?.[1].toLowerCase();
              return (
                <tr key={vendor.id}>
                  <td><Link to={`/vendors/${vendor.id}`}>{vendor.name}</Link>{vendor.is_featured && <small className="soft">Hidden gem</small>}</td>
                  <td className="hide">{place(vendor.location)}</td>
                  <td className="r num hide">{rs(vendor.avg_price_per_meal)}</td>
                  <td className="hide">
                    <Picker aria-label={`Traffic at ${vendor.name}`} title={`Traffic at ${vendor.name}`} value={live.isLive ? live.key : ''} options={[['', `Usual (${usual})`], ...CROWD]} onChange={e => setTraffic(vendor, e.target.value)} />
                  </td>
                  <td><input type="checkbox" aria-label={`${vendor.name} is taking orders`} checked={vendor.is_accepting_orders !== false}
                    onChange={e => quickSave(vendor, { is_accepting_orders: e.target.checked }, `${vendor.name} is ${e.target.checked ? 'taking orders' : 'closed for orders'}.`)} /></td>
                  <td><input type="checkbox" aria-label={`${vendor.name} is listed in the app`} checked={vendor.is_active !== false}
                    onChange={e => quickSave(vendor, { is_active: e.target.checked }, `${vendor.name} is ${e.target.checked ? 'listed again' : 'hidden from the app'}.`)} /></td>
                  <td className="do">
                    <button className="plain" onClick={() => openMenuModal(vendor)} aria-label={`Menu for ${vendor.name}`}>Menu</button>
                    <button className="plain" onClick={() => openEditModal(vendor)} aria-label={`Edit ${vendor.name}`}>Edit</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <Modal wide title={isEditing ? `Edit ${currentVendor.name || 'vendor'}` : 'Add a vendor'} onClose={() => setIsModalOpen(false)}>
          <form onSubmit={handleSave}>
            <div className="duo">
              <Field label="Stall name" name="name" required value={currentVendor.name || ''} onChange={handleChange} />
              <Field label="Place" name="location" required list="places" value={currentVendor.location || ''} onChange={handleChange} />
              <datalist id="places">{places.map(p => <option key={p} value={p} />)}</datalist>
            </div>
            <Area label="Description" name="description" value={currentVendor.description || ''} onChange={handleChange} />
            <div className="duo">
              <Field label="Cuisine" name="cuisine" required value={currentVendor.cuisine || ''} onChange={handleChange} />
              <Choice label="Origin" name="origin_tag" options={['North', 'South', 'West', 'Chinese', 'Indo-Chinese', 'Other']} value={currentVendor.origin_tag} onChange={handleChange} />
            </div>
            <div className="duo">
              <Field label="Phone" name="contact_number" type="tel" value={currentVendor.contact_number || ''} onChange={handleChange} />
              <Field label="Google Maps link" name="maps_url" type="url" placeholder="https://maps.app.goo.gl/…" value={currentVendor.maps_url || ''} onChange={handleChange} />
            </div>
            <div className="duo">
              <Choice label="Usual traffic" name="rush_level" options={[['low', 'Quiet'], ['mid', 'Steady'], ['high', 'Busy']]} value={currentVendor.rush_level} onChange={handleChange} />
              <Field label="Position in the list" name="sort_order" type="number" value={currentVendor.sort_order ?? ''} onChange={handleChange} />
            </div>
            <label className="check"><input name="is_featured" type="checkbox" checked={currentVendor.is_featured || false} onChange={handleChange} /> Show as a hidden gem</label>
            <ImageUpload
              label="Photo of their sign (a wide picture works best)" folder="logos" currentUrl={currentVendor.logo_url || undefined}
              onUpload={url => setCurrentVendor(v => ({ ...v, logo_url: url }))} onDelete={() => setCurrentVendor(v => ({ ...v, logo_url: '' }))}
            />
            <div>
              <h3>Menu photos</h3>
              <div className="duo">
                {images.map((url, index) => (
                  <ImageUpload
                    key={url || index} label="" folder="menus" currentUrl={url || undefined}
                    onUpload={newUrl => setImages(images.map((u, i) => i === index ? newUrl : u))}
                    onDelete={() => setImages(images.filter((_, i) => i !== index))}
                  />
                ))}
                <ImageUpload label="" folder="menus" multiple onUpload={url => setImages([...images, url])} onMultiUpload={urls => setImages([...images, ...urls])} />
              </div>
            </div>
            <button className="btn wide">{isEditing ? 'Save changes' : 'Add vendor'}</button>
            {isEditing && <button type="button" className="plain" style={{ justifySelf: 'start' }} onClick={() => promptDelete(currentVendor.id!)}>Delete this vendor</button>}
          </form>
        </Modal>
      )}

      {isMenuModalOpen && selectedVendorForMenu && (
        <Modal wide title={`${selectedVendorForMenu.name} menu`} onClose={() => { setIsMenuModalOpen(false); cancelEdit(); }} locked={isScanning}>
          <button type="button" className="btn" onClick={() => fileInputRef.current?.click()} disabled={isScanning}>
            <Camera aria-hidden="true" />{isScanning ? 'Reading the photos…' : 'Scan menu photos'}
          </button>
          <input type="file" ref={fileInputRef} accept="image/*" multiple onChange={handleScanMenu} hidden />

          <form onSubmit={handleAddMenuItem}>
            <div className="menuform">
              <Field label="New item" required placeholder="Paneer roll" value={newMenuItemName} onChange={e => setNewMenuItemName(e.target.value)} />
              <Field label="Category" list="categories" placeholder="Rolls" value={newMenuItemCategory} onChange={e => setNewMenuItemCategory(e.target.value)} />
              <datalist id="categories">{menuGroupNames.map(c => <option key={c} value={c} />)}</datalist>
            </div>
            {hasSizeVariants ? (
              <div className="sizes">
                <Field label="S (₹)" type="number" min={1} value={smallPrice} onChange={e => setSmallPrice(e.target.value)} />
                <Field label="M (₹)" type="number" min={1} value={mediumPrice} onChange={e => setMediumPrice(e.target.value)} />
                <Field label="L (₹)" type="number" min={1} value={largePrice} onChange={e => setLargePrice(e.target.value)} />
                <Field label="XL (₹)" type="number" min={1} value={xlPrice} onChange={e => setXlPrice(e.target.value)} />
              </div>
            ) : (
              <Field label="Price (₹)" type="number" min={1} value={newMenuItemPrice} onChange={e => setNewMenuItemPrice(e.target.value)} />
            )}
            <label className="check"><input type="checkbox" checked={hasSizeVariants} onChange={e => { setHasSizeVariants(e.target.checked); setSmallPrice(''); setMediumPrice(''); setLargePrice(''); setXlPrice(''); }} /> Comes in sizes</label>
            <button className="btn line" disabled={addingMenuItem}>{addingMenuItem ? 'Adding…' : 'Add item'}</button>
          </form>

          <h3>{menuItems.length ? `On the menu (${menuItems.length})` : 'Nothing on the menu yet. Add an item or scan a photo.'}</h3>
          <div>
            {menuItems.map(item => editingItemId === item.id ? (
              <form key={item.id} className="sumup" onSubmit={e => { e.preventDefault(); handleSaveEdit(); }}>
                <div className="menuform">
                  <Field label="Item" required value={editName} onChange={e => setEditName(e.target.value)} />
                  <Field label="Category" list="categories" value={editCategory} onChange={e => setEditCategory(e.target.value)} />
                </div>
                {editHasSizes ? (
                  <div className="sizes">
                    <Field label="S (₹)" type="number" min={1} value={editSmallPrice} onChange={e => setEditSmallPrice(e.target.value)} />
                    <Field label="M (₹)" type="number" min={1} value={editMediumPrice} onChange={e => setEditMediumPrice(e.target.value)} />
                    <Field label="L (₹)" type="number" min={1} value={editLargePrice} onChange={e => setEditLargePrice(e.target.value)} />
                    <Field label="XL (₹)" type="number" min={1} value={editXlPrice} onChange={e => setEditXlPrice(e.target.value)} />
                  </div>
                ) : (
                  <Field label="Price (₹)" type="number" min={1} value={editPrice} onChange={e => setEditPrice(e.target.value)} />
                )}
                <label className="check"><input type="checkbox" checked={editHasSizes} onChange={e => setEditHasSizes(e.target.checked)} /> Comes in sizes</label>
                <div className="two">
                  <button type="button" className="btn line" onClick={cancelEdit}>Cancel</button>
                  <button className="btn" disabled={savingEdit}>{savingEdit ? 'Saving…' : 'Save item'}</button>
                </div>
              </form>
            ) : (
              <div className="item" key={item.id}>
                <div><b>{item.name}</b> {item.is_recommended && <span className="rate" title="Stall’s pick"><Star aria-label="Stall’s pick" /></span>}<br /><span className="soft">{item.category ? `${item.category}, ` : ''}{priceText(item)}</span></div>
                <span style={{ textAlign: 'right' }}>
                  <button type="button" className="plain" onClick={() => handleToggleRecommended(item)}>{item.is_recommended ? 'Unpick' : 'Make pick'}</button>
                  <button type="button" className="plain" onClick={() => startEditItem(item)} aria-label={`Edit ${item.name}`}>Edit</button>
                  <button type="button" className="plain" onClick={() => handleDeleteMenuItem(item.id)} aria-label={`Delete ${item.name}`}>Delete</button>
                </span>
              </div>
            ))}
          </div>
        </Modal>
      )}

      <ConfirmationModal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={executeDelete}
        title="Delete this vendor?"
        message="The stall is removed from the app for everyone. You can’t undo it. To hide it for a while, untick “Listed” instead."
        confirmText="Delete vendor"
      />
    </>
  );
};

export default AdminVendors;
