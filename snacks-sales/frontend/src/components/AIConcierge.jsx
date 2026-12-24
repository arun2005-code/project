import React, { useState } from 'react';
import { X, Sparkles, ShoppingCart, Star } from 'lucide-react';

export default function AIConcierge({ open, onClose, onAddToCart }) {
  const [mood, setMood] = useState('');
  const [spice, setSpice] = useState('Any');
  const [maxPrice, setMaxPrice] = useState(500);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function handleAskAI(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/ai/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mood, spice, maxPrice }),
      });
      const data = await res.json();
      setResult(data);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-logo" style={{ width: 38, height: 38 }}>
              <Sparkles size={18} color="#fff" />
            </div>
            <div>
              <h2>AI Snack Concierge</h2>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Tell me your craving, spice level, or occasion for instant picks.
              </p>
            </div>
          </div>
          <button className="btn btn-secondary" onClick={onClose} style={{ padding: 8 }}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleAskAI} style={{ display: 'grid', gap: 12 }}>
          <input
            placeholder="e.g. spicy movie night crunch, healthy tea snack, chocolate..."
            value={mood}
            onChange={(e) => setMood(e.target.value)}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <select value={spice} onChange={(e) => setSpice(e.target.value)}>
              <option value="Any">Any Flavor / Spice</option>
              <option value="Fiery">Fiery</option>
              <option value="Medium">Medium</option>
              <option value="Mild">Mild</option>
              <option value="Savory">Savory</option>
              <option value="Sweet">Sweet</option>
            </select>
            <input
              type="number"
              min={50}
              max={2000}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max Price (₹)"
            />
          </div>
          <button className="btn btn-primary" type="submit" disabled={loading}>
            <Sparkles size={16} /> {loading ? 'Thinking...' : 'Find My Perfect Snacks'}
          </button>
        </form>

        {result && (
          <div style={{ marginTop: 20, display: 'grid', gap: 12 }}>
            <div
              style={{
                padding: 12,
                borderRadius: 12,
                background: 'color-mix(in srgb, var(--primary) 12%, transparent)',
                fontSize: '0.9rem',
                fontWeight: 600,
              }}
            >
              {result.summary}
            </div>
            {result.recommendations.map((p) => (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: 12,
                  borderRadius: 14,
                  background: 'var(--surface-muted)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ fontSize: '2rem' }}>{p.emoji}</span>
                  <div>
                    <div style={{ fontWeight: 700 }}>{p.name}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', gap: 8 }}>
                      <span>₹{p.price}</span>
                      <span>• {p.spiceLevel}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        • <Star size={12} fill="#ffb703" color="#ffb703" /> {p.ratingAvg || 'New'}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  className="btn btn-primary"
                  style={{ padding: '8px 12px', fontSize: '0.84rem' }}
                  onClick={() => onAddToCart(p)}
                >
                  <ShoppingCart size={14} /> Add
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
