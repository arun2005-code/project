import React, { useState } from 'react';
import { X, Star, ShoppingCart, Send } from 'lucide-react';

export default function ProductModal({ product, onClose, onAddToCart, onReviewSubmitted }) {
  const [author, setAuthor] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!product) return null;

  async function handleSubmitReview(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/products/${product.id}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ author: author || 'Happy Snacker', rating, comment }),
      });
      if (res.ok) {
        const updated = await res.json();
        onReviewSubmitted(updated);
        setAuthor('');
        setComment('');
        setRating(5);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: 18,
                background: `color-mix(in srgb, ${product.accentColor || '#e85d04'} 16%, transparent)`,
                display: 'grid',
                placeItems: 'center',
                fontSize: '2.4rem',
              }}
            >
              {product.emoji}
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 700 }}>
                {product.category} • {product.weight} • {product.spiceLevel}
              </div>
              <h2 style={{ fontSize: '1.45rem', marginTop: 2 }}>{product.name}</h2>
            </div>
          </div>
          <button className="btn btn-secondary" onClick={onClose} style={{ padding: 8 }}>
            <X size={18} />
          </button>
        </div>

        <p style={{ marginTop: 14, color: 'var(--text-muted)' }}>{product.description}</p>

        <div className="tags-row" style={{ marginTop: 12 }}>
          {(product.tags || []).map((t) => (
            <span key={t} className="tag">
              #{t}
            </span>
          ))}
        </div>

        <div
          style={{
            marginTop: 18,
            padding: 16,
            borderRadius: 16,
            background: 'var(--surface-muted)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div>
            <span className="price-main">₹{product.price}</span>
            {product.originalPrice > product.price && (
              <span className="price-strike">₹{product.originalPrice}</span>
            )}
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>
              {product.stock > 0 ? `${product.stock} packs ready for dispatch` : 'Currently out of stock'}
            </div>
          </div>
          <button
            className="btn btn-primary"
            disabled={product.stock <= 0}
            onClick={() => {
              onAddToCart(product);
              onClose();
            }}
          >
            <ShoppingCart size={16} /> Add to Cart
          </button>
        </div>

        {/* Ratings & Reviews */}
        <div style={{ marginTop: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3>Customer Ratings & Reviews</h3>
            <div className="rating-row">
              <Star size={16} fill="#ffb703" color="#ffb703" />
              <span>{product.ratingAvg || 'New'}</span>
              <span style={{ color: 'var(--text-muted)' }}>({product.ratingCount || 0} reviews)</span>
            </div>
          </div>

          <form
            onSubmit={handleSubmitReview}
            style={{
              display: 'grid',
              gap: 10,
              padding: 14,
              borderRadius: 16,
              border: '1px solid var(--border)',
              marginBottom: 16,
            }}
          >
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                placeholder="Your name"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                style={{ flex: 1, minWidth: 160 }}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    type="button"
                    key={star}
                    onClick={() => setRating(star)}
                    style={{ padding: 4 }}
                    title={`${star} stars`}
                  >
                    <Star
                      size={20}
                      fill={star <= rating ? '#ffb703' : 'none'}
                      color={star <= rating ? '#ffb703' : 'var(--text-muted)'}
                    />
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={2}
              placeholder="Share how crunchy, spicy, or fresh this snack was..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <button className="btn btn-primary" type="submit" disabled={submitting}>
              <Send size={15} /> {submitting ? 'Posting...' : 'Post Live Rating'}
            </button>
          </form>

          <div style={{ display: 'grid', gap: 10 }}>
            {(product.reviews || []).length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                No reviews yet. Be the first to rate this snack!
              </div>
            ) : (
              product.reviews.map((rev) => (
                <div
                  key={rev.id}
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    background: 'var(--surface-muted)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', fontWeight: 700 }}>
                    <span>{rev.author}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Star size={14} fill="#ffb703" color="#ffb703" /> {rev.rating}.0
                    </span>
                  </div>
                  {rev.comment && (
                    <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: 4 }}>{rev.comment}</p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
