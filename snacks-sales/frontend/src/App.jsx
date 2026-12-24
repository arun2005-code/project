import React, { useEffect, useMemo, useState } from 'react';
import { Star, ShoppingCart, Sparkles, Search, MessageSquare, MapPin, ExternalLink, Award } from 'lucide-react';
import { useRealtime } from './hooks/useRealtime.js';
import Navbar from './components/Navbar.jsx';
import ProductModal from './components/ProductModal.jsx';
import CartDrawer from './components/CartDrawer.jsx';
import OrderTracker from './components/OrderTracker.jsx';
import AIConcierge from './components/AIConcierge.jsx';
import AdminStudio from './components/AdminStudio.jsx';

const CATEGORIES = [
  'All',
  'Mixture & Boondi',
  'Muruku Specials',
  'Seeval Specials',
  'Peanuts & Omapodi',
];

export default function App() {
  const [theme, setTheme] = useState({
    storeName: 'Naveen Snacks',
    tagline: 'Sari Parthu Vangavum • 100% Taste is Best',
    heroTitle: '100% Pure Taste. Sari Parthu Vangavum.',
    heroSubtitle: 'Authentic South Indian snacks from Poonthamalli Street, Aalagulam.',
    promoTicker: '',
    address: 'Naveen Snacks, Poonthamalli Street, Aalagulam',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Poonthamalli+Street+Aalagulam',
    mapEmbedUrl:
      'https://maps.google.com/maps?q=Poonthamalli%20Street%2C%20Aalagulam&t=&z=14&ie=UTF8&iwloc=&output=embed',
    primaryColor: '#d9480f',
    secondaryColor: '#f59f00',
    surfaceStyle: 'warm',
    cardStyle: 'elevated',
  });
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('store');
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('featured');
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [toasts, setToasts] = useState([]);

  function pushToast(text) {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }

  useEffect(() => {
    Promise.all([
      fetch('/api/theme').then((r) => r.json()),
      fetch('/api/products').then((r) => r.json()),
      fetch('/api/orders').then((r) => r.json()),
    ])
      .then(([t, p, o]) => {
        setTheme(t);
        setProducts(p);
        setOrders(o);
      })
      .catch((err) => console.error('Initial load error:', err));
  }, []);

  // Apply live theme CSS variables
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--primary', theme.primaryColor || '#e85d04');
    root.style.setProperty('--secondary', theme.secondaryColor || '#ffb703');
    root.setAttribute('data-surface', theme.surfaceStyle || 'warm');
  }, [theme]);

  const { connected, activeUsers } = useRealtime((msg) => {
    if (msg.type === 'THEME_UPDATED') {
      setTheme(msg.payload);
      pushToast('🎨 Storefront design updated live!');
    } else if (msg.type === 'PRODUCT_CREATED') {
      setProducts((prev) => [msg.payload, ...prev.filter((p) => p.id !== msg.payload.id)]);
      pushToast(`🍿 New snack added: ${msg.payload.name}`);
    } else if (msg.type === 'PRODUCT_UPDATED') {
      setProducts((prev) => prev.map((p) => (p.id === msg.payload.id ? msg.payload : p)));
      setSelectedProduct((prev) => (prev?.id === msg.payload.id ? msg.payload : prev));
    } else if (msg.type === 'PRODUCT_DELETED') {
      setProducts((prev) => prev.filter((p) => p.id !== msg.payload.id));
    } else if (msg.type === 'PRODUCTS_SYNCED') {
      setProducts(msg.payload);
      pushToast('📦 Snacks catalog synced live!');
    } else if (msg.type === 'REVIEW_ADDED') {
      pushToast(`⭐ New ${msg.payload.review.rating}★ review on ${msg.payload.productName}`);
    } else if (msg.type === 'ORDER_CREATED') {
      setOrders((prev) => [msg.payload, ...prev.filter((o) => o.id !== msg.payload.id)]);
      pushToast(`🛍️ New live order ${msg.payload.id} placed!`);
    } else if (msg.type === 'ORDER_STATUS_UPDATED') {
      setOrders((prev) => prev.map((o) => (o.id === msg.payload.id ? msg.payload : o)));
      pushToast(`🚚 Order ${msg.payload.id} is now: ${msg.payload.status}`);
    }
  });

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (category !== 'All') {
      list = list.filter((p) => p.category.toLowerCase() === category.toLowerCase());
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    }
    if (sortBy === 'rating') {
      list.sort((a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount);
    } else if (sortBy === 'price-asc') {
      list.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      list.sort((a, b) => b.price - a.price);
    } else {
      list.sort((a, b) => Number(b.featured) - Number(a.featured) || b.ratingAvg - a.ratingAvg);
    }
    return list;
  }, [products, category, search, sortBy]);

  function addToCart(product) {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.id === product.id ? { ...i, qty: Math.min(product.stock, i.qty + 1) } : i
        );
      }
      return [...prev, { ...product, qty: 1 }];
    });
    pushToast(`Added ${product.name} to bag`);
  }

  function updateCartQty(id, qty) {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.id !== id));
    } else {
      setCart((prev) => prev.map((i) => (i.id === id ? { ...i, qty } : i)));
    }
  }

  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const avgStoreRating = products.length
    ? (products.reduce((s, p) => s + (p.ratingAvg || 5), 0) / products.length).toFixed(1)
    : '4.9';

  return (
    <div>
      <Navbar
        theme={theme}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onOpenAI={() => setAiOpen(true)}
        activeUsers={activeUsers}
        connected={connected}
      />

      <main className="container">
        {activeTab === 'store' && (
          <>
            <section className="hero">
              <div>
                <div className="hero-badge">
                  <Award size={14} /> Sari Parthu Vangavum • 100% Taste Guarantee
                </div>
                <h1>{theme.heroTitle}</h1>
                <p>{theme.heroSubtitle}</p>
                <div className="hero-actions">
                  <button className="btn btn-primary" onClick={() => setAiOpen(true)}>
                    <Sparkles size={16} /> Ask AI Snack Concierge
                  </button>
                  <a
                    className="btn btn-secondary"
                    href={theme.mapUrl || 'https://www.google.com/maps/search/?api=1&query=Poonthamalli+Street+Aalagulam'}
                    target="_blank"
                    rel="noreferrer"
                    style={{ textDecoration: 'none' }}
                  >
                    <MapPin size={16} /> Poonthamalli St, Aalagulam
                  </a>
                  <button className="btn btn-secondary" onClick={() => setActiveTab('admin')}>
                    Edit & Decorate
                  </button>
                </div>
              </div>
              <div className="hero-stats">
                <div className="stat-card">
                  <div className="stat-value">{products.length}</div>
                  <div className="stat-label">Fresh Snacks Available</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value">⭐ {avgStoreRating}</div>
                  <div className="stat-label">Verified Customer Rating</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value">{activeUsers}</div>
                  <div className="stat-label">People Shopping Live</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value">{orders.length}</div>
                  <div className="stat-label">Real-Time Orders</div>
                </div>
              </div>
            </section>

            <section className="filter-bar">
              <div className="category-pills">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    className={`pill ${category === cat ? 'active' : ''}`}
                    onClick={() => setCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="search-sort">
                <div style={{ position: 'relative' }}>
                  <Search
                    size={15}
                    style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                  />
                  <input
                    style={{ paddingLeft: 34 }}
                    placeholder="Search snacks..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                  <option value="featured">Sort: Featured</option>
                  <option value="rating">Sort: Highest Rated</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </div>
            </section>

            <section className="product-grid">
              {filteredProducts.map((product) => (
                <article key={product.id} className={`product-card ${theme.cardStyle || 'elevated'}`}>
                  <div
                    className="product-visual"
                    onClick={() => setSelectedProduct(product)}
                    style={{
                      cursor: 'pointer',
                      background: `linear-gradient(135deg, color-mix(in srgb, ${product.accentColor || '#e85d04'} 18%, transparent), color-mix(in srgb, var(--secondary) 16%, transparent))`,
                    }}
                  >
                    <span className="product-badge">{product.weight}</span>
                    <span className="spice-badge">{product.spiceLevel}</span>
                    <span>{product.emoji}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)' }}>
                      {product.category}
                    </span>
                    <div className="rating-row">
                      <Star size={14} fill="#ffb703" color="#ffb703" />
                      <span>{product.ratingAvg || 'New'}</span>
                      <span style={{ color: 'var(--text-muted)' }}>({product.ratingCount || 0})</span>
                    </div>
                  </div>

                  <h3
                    className="product-title"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedProduct(product)}
                  >
                    {product.name}
                  </h3>
                  <p className="product-desc">{product.description}</p>

                  <div className="tags-row">
                    {(product.tags || []).slice(0, 3).map((t) => (
                      <span key={t} className="tag">
                        {t}
                      </span>
                    ))}
                  </div>

                  <div className="price-row">
                    <div>
                      <span className="price-main">₹{product.price}</span>
                      {product.originalPrice > product.price && (
                        <span className="price-strike">₹{product.originalPrice}</span>
                      )}
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {product.stock > 0 ? `${product.stock} in stock` : 'Sold out'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '9px 11px' }}
                        onClick={() => setSelectedProduct(product)}
                        title="View & Rate"
                      >
                        <MessageSquare size={15} />
                      </button>
                      <button
                        className="btn btn-primary"
                        style={{ padding: '9px 14px' }}
                        disabled={product.stock <= 0}
                        onClick={() => addToCart(product)}
                      >
                        <ShoppingCart size={15} /> Add
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </section>

            {/* Company Location & Google Maps API Section */}
            <section
              style={{
                marginBottom: 48,
                padding: 26,
                borderRadius: 24,
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                boxShadow: 'var(--shadow)',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: 22,
                alignItems: 'center',
              }}
            >
              <div>
                <div className="hero-badge">
                  <MapPin size={14} /> Visit Our Kitchen & Store
                </div>
                <h2 style={{ fontSize: '1.6rem', marginBottom: 8 }}>{theme.storeName}</h2>
                <p style={{ color: 'var(--text-muted)', marginBottom: 14 }}>
                  {theme.address || 'Naveen Snacks, Poonthamalli Street, Aalagulam'} — <strong>Sari Parthu Vangavum</strong>! Come taste our freshly prepared Meechar, Karapoonthi, Seeval, Melagu Seeval, Muruku, Thengapaal Muruku, Butter Muruku, Masal Kadalai & Omapodi.
                </p>
                <a
                  className="btn btn-primary"
                  href={theme.mapUrl || 'https://www.google.com/maps/search/?api=1&query=Poonthamalli+Street+Aalagulam'}
                  target="_blank"
                  rel="noreferrer"
                  style={{ textDecoration: 'none' }}
                >
                  <ExternalLink size={16} /> Open in Google Maps
                </a>
              </div>
              <div
                style={{
                  borderRadius: 18,
                  overflow: 'hidden',
                  border: '1px solid var(--border)',
                  height: 240,
                  background: 'var(--surface-muted)',
                }}
              >
                <iframe
                  title="Naveen Snacks Location Map"
                  src={
                    theme.mapEmbedUrl ||
                    'https://maps.google.com/maps?q=Poonthamalli%20Street%2C%20Aalagulam&t=&z=14&ie=UTF8&iwloc=&output=embed'
                  }
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </section>
          </>
        )}

        {activeTab === 'tracker' && (
          <OrderTracker
            orders={orders}
            selectedOrderId={selectedOrderId}
            setSelectedOrderId={setSelectedOrderId}
          />
        )}

        {activeTab === 'admin' && (
          <AdminStudio
            products={products}
            orders={orders}
            theme={theme}
            onThemeUpdated={setTheme}
          />
        )}
      </main>

      <ProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={addToCart}
        onReviewSubmitted={(updated) => setSelectedProduct(updated)}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onUpdateQty={updateCartQty}
        onRemove={(id) => setCart((prev) => prev.filter((i) => i.id !== id))}
        onOrderPlaced={(order) => {
          setCart([]);
          setCartOpen(false);
          setSelectedOrderId(order.id);
          setActiveTab('tracker');
          pushToast(`🎉 Order ${order.id} placed! Tracking live.`);
        }}
      />

      <AIConcierge open={aiOpen} onClose={() => setAiOpen(false)} onAddToCart={addToCart} />

      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
