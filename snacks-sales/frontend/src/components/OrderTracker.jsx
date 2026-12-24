import React, { useState } from 'react';
import { Search, Clock, CheckCircle2, Truck, Package, ChefHat } from 'lucide-react';

const STAGES = [
  { key: 'Pending', label: 'Order Received', icon: Clock },
  { key: 'Preparing', label: 'Freshly Packing', icon: ChefHat },
  { key: 'Packed', label: 'Quality Sealed', icon: Package },
  { key: 'Out for Delivery', label: 'Out for Delivery', icon: Truck },
  { key: 'Delivered', label: 'Delivered', icon: CheckCircle2 },
];

export default function OrderTracker({ orders, selectedOrderId, setSelectedOrderId }) {
  const [lookupId, setLookupId] = useState(selectedOrderId || '');

  const activeOrder =
    orders.find((o) => o.id.toLowerCase() === (selectedOrderId || '').toLowerCase()) || orders[0];

  const currentIndex = activeOrder ? STAGES.findIndex((s) => s.key === activeOrder.status) : -1;

  function handleLookup(e) {
    e.preventDefault();
    if (lookupId.trim()) {
      setSelectedOrderId(lookupId.trim());
    }
  }

  return (
    <div style={{ margin: '28px 0 48px', display: 'grid', gap: 20 }}>
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 22,
          padding: 24,
          boxShadow: 'var(--shadow)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2>Real-Time Order Tracker</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
              Status updates automatically in real time as our kitchen packs and dispatches your snacks.
            </p>
          </div>
          <form onSubmit={handleLookup} style={{ display: 'flex', gap: 8 }}>
            <input
              placeholder="Order ID (e.g. SNK-1041)"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
            />
            <button className="btn btn-primary" type="submit">
              <Search size={16} /> Track
            </button>
          </form>
        </div>

        {activeOrder ? (
          <div style={{ marginTop: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <span style={{ fontWeight: 800, fontSize: '1.2rem' }}>{activeOrder.id}</span>
                <span style={{ marginLeft: 10, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  for {activeOrder.customerName}
                </span>
              </div>
              <span
                style={{
                  padding: '5px 12px',
                  borderRadius: 999,
                  background: 'color-mix(in srgb, var(--primary) 15%, transparent)',
                  color: 'var(--primary)',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                }}
              >
                Live Status: {activeOrder.status}
              </span>
            </div>

            <div className="tracker-steps">
              {STAGES.map((stage, idx) => {
                const Icon = stage.icon;
                const done = idx <= currentIndex;
                return (
                  <div key={stage.key} className={`tracker-step ${done ? 'done' : ''}`}>
                    <Icon size={20} style={{ margin: '0 auto 6px', display: 'block' }} />
                    <div>{stage.label}</div>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 14,
                padding: 16,
                borderRadius: 16,
                background: 'var(--surface-muted)',
              }}
            >
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>ITEMS</div>
                {activeOrder.items.map((it) => (
                  <div key={it.productId} style={{ fontSize: '0.9rem', marginTop: 4 }}>
                    {it.emoji} {it.name} × {it.qty}
                  </div>
                ))}
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>DELIVERY ADDRESS</div>
                <div style={{ fontSize: '0.9rem', marginTop: 4 }}>{activeOrder.address}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>TOTAL PAID</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, marginTop: 4 }}>
                  ₹{activeOrder.total} ({activeOrder.paymentMethod})
                </div>
              </div>
            </div>
          </div>
        ) : (
          <p style={{ marginTop: 20, color: 'var(--text-muted)' }}>No orders yet. Place an order from the storefront!</p>
        )}
      </div>

      {orders.length > 1 && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {orders.slice(0, 6).map((ord) => (
            <button
              key={ord.id}
              className={`pill ${activeOrder?.id === ord.id ? 'active' : ''}`}
              onClick={() => {
                setSelectedOrderId(ord.id);
                setLookupId(ord.id);
              }}
            >
              {ord.id} • {ord.status}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
