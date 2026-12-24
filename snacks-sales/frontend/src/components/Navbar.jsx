import React from 'react';
import { ShoppingBag, Sparkles, Sliders, PackageCheck, Store } from 'lucide-react';

export default function Navbar({
  theme,
  activeTab,
  setActiveTab,
  cartCount,
  onOpenCart,
  onOpenAI,
  activeUsers,
  connected,
}) {
  return (
    <>
      {theme.promoTicker && <div className="promo-ticker">{theme.promoTicker}</div>}
      <header className="navbar">
        <div className="navbar-inner">
          <div className="brand" onClick={() => setActiveTab('store')} style={{ cursor: 'pointer' }}>
            <div className="brand-logo">🍿</div>
            <div>
              <div className="brand-title">{theme.storeName || 'Naveen Snacks'}</div>
              <div className="brand-sub">{theme.tagline}</div>
            </div>
          </div>

          <nav className="nav-tabs">
            <button
              className={`nav-tab ${activeTab === 'store' ? 'active' : ''}`}
              onClick={() => setActiveTab('store')}
            >
              <Store size={16} /> Storefront
            </button>
            <button
              className={`nav-tab ${activeTab === 'tracker' ? 'active' : ''}`}
              onClick={() => setActiveTab('tracker')}
            >
              <PackageCheck size={16} /> Track Order
            </button>
            <button
              className={`nav-tab ${activeTab === 'admin' ? 'active' : ''}`}
              onClick={() => setActiveTab('admin')}
            >
              <Sliders size={16} /> Admin & AI Studio
            </button>
          </nav>

          <div className="nav-actions">
            <div className="live-pill" title={connected ? 'Real-time WebSocket connected' : 'Reconnecting...'}>
              <span className="live-dot" style={{ background: connected ? '#10b981' : '#f59e0b' }} />
              <span>{activeUsers} live</span>
            </div>

            <button className="btn btn-secondary" onClick={onOpenAI} title="AI Snack Concierge">
              <Sparkles size={16} /> AI Picks
            </button>

            <button className="btn btn-primary" onClick={onOpenCart}>
              <ShoppingBag size={16} />
              <span>Cart ({cartCount})</span>
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
