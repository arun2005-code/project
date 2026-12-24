import React, { useState } from 'react';
import { X, Plus, Minus, Trash2, CheckCircle2 } from 'lucide-react';

export default function CartDrawer({ open, onClose, cart, onUpdateQty, onRemove, onOrderPlaced }) {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI / Instant');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const deliveryFee = subtotal >= 499 || subtotal === 0 ? 0 : 40;
  const total = subtotal + deliveryFee;

  async function handleCheckout(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          phone,
          address,
          paymentMethod,
          notes,
          items: cart.map((c) => ({ productId: c.id, qty: c.qty })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Checkout failed.');
      } else {
        onOrderPlaced(data);
        setCustomerName('');
        setPhone('');
        setAddress('');
        setNotes('');
      }
    } catch {
      setError('Network error while placing order.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '1.35rem' }}>Your Snack Bag</h2>
          <button className="btn btn-secondary" onClick={onClose} style={{ padding: 8 }}>
            <X size={18} />
          </button>
        </div>

        {cart.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-muted)' }}>
            <div style={{ fontSize: '3rem', marginBottom: 8 }}>🛍️</div>
            <p>Your snack bag is empty. Add some crunchy treats to get started!</p>
          </div>
        ) : (
          <>
            <div style={{ display: 'grid', gap: 10 }}>
              {cart.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: 12,
                    borderRadius: 14,
                    background: 'var(--surface-muted)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <span style={{ fontSize: '1.8rem' }}>{item.emoji}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{item.name}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      ₹{item.price} × {item.qty} = ₹{item.price * item.qty}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: 6 }}
                      onClick={() => onUpdateQty(item.id, item.qty - 1)}
                    >
                      <Minus size={14} />
                    </button>
                    <span style={{ minWidth: 18, textAlign: 'center', fontWeight: 700 }}>{item.qty}</span>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: 6 }}
                      onClick={() => onUpdateQty(item.id, item.qty + 1)}
                    >
                      <Plus size={14} />
                    </button>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: 6, color: '#e63946' }}
                      onClick={() => onRemove(item.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                padding: 14,
                borderRadius: 16,
                background: 'var(--surface-muted)',
                border: '1px solid var(--border)',
                display: 'grid',
                gap: 6,
                fontSize: '0.92rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Subtotal</span>
                <span>₹{subtotal}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Delivery</span>
                <span>{deliveryFee === 0 ? 'FREE 🎉' : `₹${deliveryFee}`}</span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontWeight: 800,
                  fontSize: '1.08rem',
                  paddingTop: 6,
                  borderTop: '1px dashed var(--border)',
                }}
              >
                <span>Total</span>
                <span>₹{total}</span>
              </div>
            </div>

            <form onSubmit={handleCheckout} style={{ display: 'grid', gap: 10 }}>
              <h3>Delivery Details</h3>
              {error && (
                <div style={{ color: '#e63946', fontSize: '0.86rem', fontWeight: 600 }}>{error}</div>
              )}
              <input
                required
                placeholder="Full Name *"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
              <input
                placeholder="Phone Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <textarea
                required
                rows={2}
                placeholder="Delivery Address *"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                <option>UPI / Instant</option>
                <option>Cash on Delivery</option>
                <option>Card Payment</option>
              </select>
              <input
                placeholder="Delivery notes (optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                <CheckCircle2 size={17} /> {submitting ? 'Placing Order...' : `Place Live Order • ₹${total}`}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
