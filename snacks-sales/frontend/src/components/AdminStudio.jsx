import React, { useState } from 'react';
import { Palette, Plus, Trash2, Wand2, Upload, Check, Package } from 'lucide-react';

const STATUS_FLOW = ['Pending', 'Preparing', 'Packed', 'Out for Delivery', 'Delivered'];

const EMPTY_FORM = {
  name: '',
  category: 'Mixture & Boondi',
  price: 120,
  originalPrice: 145,
  weight: '250g',
  stock: 40,
  spiceLevel: 'Medium',
  tags: '100% Taste, Fresh Batch',
  description: '',
  emoji: '🥨',
  accentColor: '#d9480f',
  featured: false,
};

export default function AdminStudio({ products, orders, theme, onThemeUpdated }) {
  const [subTab, setSubTab] = useState('orders');
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [bulkText, setBulkText] = useState('');
  const [themeDraft, setThemeDraft] = useState(theme);
  const [statusMsg, setStatusMsg] = useState('');

  async function updateOrderStatus(orderId, status) {
    await fetch(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
  }

  async function handleGenerateCopy() {
    const res = await fetch('/api/ai/generate-copy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.name || 'Artisan Snack',
        category: form.category,
        spiceLevel: form.spiceLevel,
      }),
    });
    const data = await res.json();
    setForm((prev) => ({
      ...prev,
      description: data.description,
      tags: data.tags.join(', '),
    }));
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    const url = editingId ? `/api/products/${editingId}` : '/api/products';
    const method = editingId ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setForm(EMPTY_FORM);
      setEditingId(null);
      setStatusMsg(editingId ? 'Snack updated live!' : 'New snack published live!');
      setTimeout(() => setStatusMsg(''), 3000);
    }
  }

  async function handleDeleteProduct(id) {
    await fetch(`/api/products/${id}`, { method: 'DELETE' });
  }

  async function handleBulkImport() {
    try {
      const items = JSON.parse(bulkText);
      const res = await fetch('/api/products/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, mode: 'append' }),
      });
      if (res.ok) {
        setBulkText('');
        setStatusMsg('Bulk snacks imported & synced live!');
        setTimeout(() => setStatusMsg(''), 3000);
      }
    } catch {
      setStatusMsg('Invalid JSON format. Example: [{"name":"Masala Peanuts","price":90,"emoji":"🥜"}]');
    }
  }

  async function applyPreset(vibe) {
    const res = await fetch('/api/ai/suggest-theme', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vibe }),
    });
    const preset = await res.json();
    const merged = { ...themeDraft, ...preset };
    setThemeDraft(merged);
    await saveTheme(merged);
  }

  async function saveTheme(draft = themeDraft) {
    const res = await fetch('/api/theme', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draft),
    });
    if (res.ok) {
      const saved = await res.json();
      onThemeUpdated(saved);
      setStatusMsg('Storefront design & decoration updated for all live users!');
      setTimeout(() => setStatusMsg(''), 3000);
    }
  }

  return (
    <div style={{ margin: '28px 0 48px', display: 'grid', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2>Admin, Catalog & AI Decoration Studio</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
            Every edit here broadcasts in real time to all connected shoppers.
          </p>
        </div>

        <div className="nav-tabs">
          <button className={`nav-tab ${subTab === 'orders' ? 'active' : ''}`} onClick={() => setSubTab('orders')}>
            <Package size={15} /> Live Orders ({orders.length})
          </button>
          <button className={`nav-tab ${subTab === 'catalog' ? 'active' : ''}`} onClick={() => setSubTab('catalog')}>
            <Plus size={15} /> Snacks Catalog ({products.length})
          </button>
          <button className={`nav-tab ${subTab === 'design' ? 'active' : ''}`} onClick={() => setSubTab('design')}>
            <Palette size={15} /> AI Design & Decoration
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 14,
            background: 'color-mix(in srgb, #10b981 15%, transparent)',
            border: '1px solid #10b981',
            fontWeight: 600,
          }}
        >
          <Check size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {statusMsg}
        </div>
      )}

      {subTab === 'orders' && (
        <div style={{ display: 'grid', gap: 14 }}>
          {orders.map((ord) => (
            <div
              key={ord.id}
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 18,
                padding: 18,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 14,
              }}
            >
              <div>
                <div style={{ fontWeight: 800 }}>
                  {ord.id} • {ord.customerName} • ₹{ord.total}
                </div>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  {ord.items.map((i) => `${i.emoji} ${i.name} (×${i.qty})`).join(', ')}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  📍 {ord.address}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {STATUS_FLOW.map((st) => (
                  <button
                    key={st}
                    className={`pill ${ord.status === st ? 'active' : ''}`}
                    onClick={() => updateOrderStatus(ord.id, st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'catalog' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
          <form
            onSubmit={handleSaveProduct}
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 20,
              padding: 20,
              display: 'grid',
              gap: 10,
              alignContent: 'start',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>{editingId ? 'Edit Snack' : 'Add New Snack'}</h3>
              <button type="button" className="btn btn-secondary" onClick={handleGenerateCopy}>
                <Wand2 size={15} /> AI Write Copy
              </button>
            </div>
            <input
              required
              placeholder="Snack Name *"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option>Mixture & Boondi</option>
                <option>Muruku Specials</option>
                <option>Seeval Specials</option>
                <option>Peanuts & Omapodi</option>
              </select>
              <select value={form.spiceLevel} onChange={(e) => setForm({ ...form, spiceLevel: e.target.value })}>
                <option>Mild</option>
                <option>Medium</option>
                <option>Fiery</option>
                <option>Savory</option>
                <option>Sweet</option>
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <input
                type="number"
                placeholder="Price ₹"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
              <input
                type="number"
                placeholder="Stock"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
              />
              <input
                placeholder="Weight"
                value={form.weight}
                onChange={(e) => setForm({ ...form, weight: e.target.value })}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr', gap: 8 }}>
              <input
                placeholder="Emoji"
                value={form.emoji}
                onChange={(e) => setForm({ ...form, emoji: e.target.value })}
              />
              <input
                placeholder="Tags (comma-separated)"
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.target.value })}
              />
            </div>
            <textarea
              rows={2}
              placeholder="Snack description..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary" type="submit" style={{ flex: 1 }}>
                {editingId ? 'Save Changes' : 'Publish Snack Live'}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setEditingId(null);
                    setForm(EMPTY_FORM);
                  }}
                >
                  Cancel
                </button>
              )}
            </div>

            <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px dashed var(--border)', display: 'grid', gap: 8 }}>
              <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Bulk JSON Import (for your full snacks list)</div>
              <textarea
                rows={3}
                placeholder='[{"name": "Masala Peanuts", "price": 85, "category": "Namkeen & Savories", "emoji": "🥜"}]'
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
              />
              <button type="button" className="btn btn-secondary" onClick={handleBulkImport}>
                <Upload size={15} /> Import Snacks JSON
              </button>
            </div>
          </form>

          <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
            {products.map((p) => (
              <div
                key={p.id}
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 16,
                  padding: 14,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: '1.8rem' }}>{p.emoji}</span>
                  <div>
                    <div style={{ fontWeight: 700 }}>{p.name}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      ₹{p.price} • Stock: {p.stock} • ⭐ {p.ratingAvg || 'New'}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn btn-secondary"
                    style={{ padding: '6px 10px', fontSize: '0.82rem' }}
                    onClick={() => {
                      setEditingId(p.id);
                      setForm({ ...p, tags: (p.tags || []).join(', ') });
                    }}
                  >
                    Edit
                  </button>
                  <button
                    className="btn btn-secondary"
                    style={{ padding: '6px 10px', color: '#e63946' }}
                    onClick={() => handleDeleteProduct(p.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'design' && (
        <div
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 22,
            padding: 24,
            display: 'grid',
            gap: 18,
          }}
        >
          <div>
            <h3>1-Click AI Theme & Decoration Presets</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
              <button className="pill" onClick={() => applyPreset('artisanal-spice')}>
                🔥 Artisanal Spice
              </button>
              <button className="pill" onClick={() => applyPreset('midnight-crunch')}>
                🌙 Midnight Crunch
              </button>
              <button className="pill" onClick={() => applyPreset('matcha-garden')}>
                🌿 Matcha & Healthy
              </button>
              <button className="pill" onClick={() => applyPreset('festive-gold')}>
                ✨ Festive Gold
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
            <input
              placeholder="Store Name"
              value={themeDraft.storeName}
              onChange={(e) => setThemeDraft({ ...themeDraft, storeName: e.target.value })}
            />
            <input
              placeholder="Tagline"
              value={themeDraft.tagline}
              onChange={(e) => setThemeDraft({ ...themeDraft, tagline: e.target.value })}
            />
            <input
              placeholder="Hero Headline"
              value={themeDraft.heroTitle}
              onChange={(e) => setThemeDraft({ ...themeDraft, heroTitle: e.target.value })}
            />
            <select
              value={themeDraft.surfaceStyle}
              onChange={(e) => setThemeDraft({ ...themeDraft, surfaceStyle: e.target.value })}
            >
              <option value="warm">Warm Cream Surface</option>
              <option value="dark">Midnight Dark Surface</option>
              <option value="pastel">Fresh Pastel Surface</option>
            </select>
            <select
              value={themeDraft.cardStyle}
              onChange={(e) => setThemeDraft({ ...themeDraft, cardStyle: e.target.value })}
            >
              <option value="elevated">Elevated Shadow Cards</option>
              <option value="glass">Glassmorphism Cards</option>
              <option value="minimal">Clean Minimal Cards</option>
            </select>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Primary:</label>
              <input
                type="color"
                value={themeDraft.primaryColor}
                onChange={(e) => setThemeDraft({ ...themeDraft, primaryColor: e.target.value })}
                style={{ padding: 4, width: 52, height: 38 }}
              />
              <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Accent:</label>
              <input
                type="color"
                value={themeDraft.secondaryColor}
                onChange={(e) => setThemeDraft({ ...themeDraft, secondaryColor: e.target.value })}
                style={{ padding: 4, width: 52, height: 38 }}
              />
            </div>
          </div>

          <input
            placeholder="Company Address (e.g. Naveen Snacks, Poonthamalli Street, Aalagulam)"
            value={themeDraft.address || ''}
            onChange={(e) => setThemeDraft({ ...themeDraft, address: e.target.value })}
          />
          <input
            placeholder="Google Maps Link"
            value={themeDraft.mapUrl || ''}
            onChange={(e) => setThemeDraft({ ...themeDraft, mapUrl: e.target.value })}
          />
          <input
            placeholder="Live Promo Ticker Banner"
            value={themeDraft.promoTicker}
            onChange={(e) => setThemeDraft({ ...themeDraft, promoTicker: e.target.value })}
          />
          <textarea
            rows={2}
            placeholder="Hero Subtitle"
            value={themeDraft.heroSubtitle}
            onChange={(e) => setThemeDraft({ ...themeDraft, heroSubtitle: e.target.value })}
          />

          <button className="btn btn-primary" onClick={() => saveTheme(themeDraft)} style={{ justifySelf: 'start' }}>
            <Palette size={16} /> Apply & Broadcast Design Live
          </button>
        </div>
      )}
    </div>
  );
}
