import express from 'express';
import cors from 'cors';
import http from 'http';
import { WebSocketServer } from 'ws';
import { loadDb, saveDb } from './data/store.js';

const PORT = process.env.PORT || 4000;
const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

let db = loadDb();

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(type, payload) {
  const message = JSON.stringify({ type, payload, timestamp: new Date().toISOString() });
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(message);
    }
  });
}

wss.on('connection', (ws) => {
  broadcast('ACTIVE_USERS', { count: wss.clients.size });
  ws.send(
    JSON.stringify({
      type: 'CONNECTED',
      payload: { activeUsers: wss.clients.size },
      timestamp: new Date().toISOString(),
    })
  );

  ws.on('close', () => {
    broadcast('ACTIVE_USERS', { count: wss.clients.size });
  });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', activeUsers: wss.clients.size, productsCount: db.products.length });
});

// --- THEME / DECORATION ENDPOINTS ---
app.get('/api/theme', (req, res) => {
  res.json(db.theme);
});

app.put('/api/theme', (req, res) => {
  db.theme = { ...db.theme, ...req.body };
  saveDb(db);
  broadcast('THEME_UPDATED', db.theme);
  res.json(db.theme);
});

// --- PRODUCTS ENDPOINTS ---
app.get('/api/products', (req, res) => {
  const { category, search, sort } = req.query;
  let items = [...db.products];

  if (category && category !== 'All') {
    items = items.filter((p) => p.category.toLowerCase() === category.toLowerCase());
  }
  if (search) {
    const q = search.toLowerCase();
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  }
  if (sort === 'rating') {
    items.sort((a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount);
  } else if (sort === 'price-asc') {
    items.sort((a, b) => a.price - b.price);
  } else if (sort === 'price-desc') {
    items.sort((a, b) => b.price - a.price);
  } else {
    items.sort((a, b) => Number(b.featured) - Number(a.featured) || b.ratingAvg - a.ratingAvg);
  }

  res.json(items);
});

app.post('/api/products', (req, res) => {
  const body = req.body;
  if (!body.name || body.price === undefined) {
    return res.status(400).json({ error: 'Product name and price are required.' });
  }
  const newProduct = {
    id: `snk-${Date.now()}`,
    name: String(body.name).trim(),
    category: body.category || 'Chips & Crisps',
    price: Number(body.price),
    originalPrice: body.originalPrice ? Number(body.originalPrice) : Math.round(Number(body.price) * 1.15),
    weight: body.weight || '100g',
    stock: body.stock !== undefined ? Number(body.stock) : 25,
    spiceLevel: body.spiceLevel || 'Medium',
    tags: Array.isArray(body.tags)
      ? body.tags
      : typeof body.tags === 'string'
      ? body.tags.split(',').map((t) => t.trim()).filter(Boolean)
      : ['Fresh'],
    description: body.description || 'Crafted fresh in small batches with premium ingredients.',
    emoji: body.emoji || '🥨',
    accentColor: body.accentColor || '#e85d04',
    featured: Boolean(body.featured),
    ratingAvg: 0,
    ratingCount: 0,
    reviews: [],
  };

  db.products.unshift(newProduct);
  saveDb(db);
  broadcast('PRODUCT_CREATED', newProduct);
  res.status(201).json(newProduct);
});

app.post('/api/products/bulk', (req, res) => {
  const { items, mode = 'append' } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Provide a non-empty items array.' });
  }
  const formatted = items.map((item, idx) => ({
    id: item.id || `snk-${Date.now()}-${idx}`,
    name: String(item.name || `Snack ${idx + 1}`).trim(),
    category: item.category || 'Chips & Crisps',
    price: Number(item.price || 99),
    originalPrice: item.originalPrice ? Number(item.originalPrice) : Math.round(Number(item.price || 99) * 1.15),
    weight: item.weight || '100g',
    stock: item.stock !== undefined ? Number(item.stock) : 30,
    spiceLevel: item.spiceLevel || 'Medium',
    tags: Array.isArray(item.tags) ? item.tags : ['Fresh'],
    description: item.description || 'Freshly prepared artisan snack.',
    emoji: item.emoji || '🍿',
    accentColor: item.accentColor || '#e85d04',
    featured: Boolean(item.featured),
    ratingAvg: Number(item.ratingAvg || 0),
    ratingCount: Number(item.ratingCount || 0),
    reviews: Array.isArray(item.reviews) ? item.reviews : [],
  }));

  if (mode === 'replace') {
    db.products = formatted;
  } else {
    db.products = [...formatted, ...db.products];
  }
  saveDb(db);
  broadcast('PRODUCTS_SYNCED', db.products);
  res.json({ count: formatted.length, products: db.products });
});

app.put('/api/products/:id', (req, res) => {
  const idx = db.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Product not found.' });

  const existing = db.products[idx];
  const body = req.body;
  const updated = {
    ...existing,
    ...body,
    price: body.price !== undefined ? Number(body.price) : existing.price,
    originalPrice: body.originalPrice !== undefined ? Number(body.originalPrice) : existing.originalPrice,
    stock: body.stock !== undefined ? Number(body.stock) : existing.stock,
    tags: Array.isArray(body.tags)
      ? body.tags
      : typeof body.tags === 'string'
      ? body.tags.split(',').map((t) => t.trim()).filter(Boolean)
      : existing.tags,
  };

  db.products[idx] = updated;
  saveDb(db);
  broadcast('PRODUCT_UPDATED', updated);
  res.json(updated);
});

app.delete('/api/products/:id', (req, res) => {
  const idx = db.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Product not found.' });
  const [removed] = db.products.splice(idx, 1);
  saveDb(db);
  broadcast('PRODUCT_DELETED', { id: removed.id });
  res.json({ deleted: removed.id });
});

// --- RATINGS & REVIEWS ---
app.post('/api/products/:id/reviews', (req, res) => {
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  const rating = Number(req.body.rating);
  const author = (req.body.author || 'Guest Snacker').trim();
  const comment = (req.body.comment || '').trim();

  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
  }

  const review = {
    id: `rev-${Date.now()}`,
    author,
    rating,
    comment,
    createdAt: new Date().toISOString(),
  };

  product.reviews = [review, ...(product.reviews || [])];
  const sum = product.reviews.reduce((acc, r) => acc + r.rating, 0);
  product.ratingCount = product.reviews.length;
  product.ratingAvg = Number((sum / product.ratingCount).toFixed(1));

  saveDb(db);
  broadcast('PRODUCT_UPDATED', product);
  broadcast('REVIEW_ADDED', { productId: product.id, productName: product.name, review });
  res.status(201).json(product);
});

// --- ORDERS ENDPOINTS ---
const VALID_STATUSES = ['Pending', 'Preparing', 'Packed', 'Out for Delivery', 'Delivered', 'Cancelled'];

app.get('/api/orders', (req, res) => {
  res.json(db.orders);
});

app.get('/api/orders/:id', (req, res) => {
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  res.json(order);
});

app.post('/api/orders', (req, res) => {
  const { customerName, phone, address, items, paymentMethod = 'UPI / Instant', notes = '' } = req.body;
  if (!customerName || !address || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Customer name, delivery address, and cart items are required.' });
  }

  const resolvedItems = [];
  let subtotal = 0;

  for (const cartItem of items) {
    const product = db.products.find((p) => p.id === cartItem.productId);
    if (!product) {
      return res.status(404).json({ error: `Product ${cartItem.productId} not found.` });
    }
    const qty = Math.max(1, Number(cartItem.qty || 1));
    if (product.stock < qty) {
      return res.status(400).json({ error: `Only ${product.stock} left in stock for ${product.name}.` });
    }
    resolvedItems.push({
      productId: product.id,
      name: product.name,
      price: product.price,
      qty,
      emoji: product.emoji,
    });
    subtotal += product.price * qty;
  }

  // Deduct stock atomically after validation
  for (const item of resolvedItems) {
    const product = db.products.find((p) => p.id === item.productId);
    product.stock -= item.qty;
    broadcast('PRODUCT_UPDATED', product);
  }

  const deliveryFee = subtotal >= 499 ? 0 : 40;
  const orderNumber = 1042 + db.orders.length;
  const newOrder = {
    id: `SNK-${orderNumber}`,
    customerName: String(customerName).trim(),
    phone: String(phone || 'Not provided').trim(),
    address: String(address).trim(),
    items: resolvedItems,
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
    status: 'Pending',
    paymentMethod,
    notes: String(notes).trim(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.orders.unshift(newOrder);
  saveDb(db);
  broadcast('ORDER_CREATED', newOrder);
  res.status(201).json(newOrder);
});

app.patch('/api/orders/:id/status', (req, res) => {
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const { status } = req.body;
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Invalid status. Allowed: ${VALID_STATUSES.join(', ')}` });
  }

  order.status = status;
  order.updatedAt = new Date().toISOString();
  saveDb(db);
  broadcast('ORDER_STATUS_UPDATED', order);
  res.json(order);
});

// --- AI STUDIO & CONCIERGE ENDPOINTS ---
app.post('/api/ai/recommend', (req, res) => {
  const { mood = '', spice = 'Any', maxPrice = 1000 } = req.body;
  const q = mood.toLowerCase();

  const scored = db.products
    .filter((p) => p.stock > 0 && p.price <= Number(maxPrice || 1000))
    .map((p) => {
      let score = p.ratingAvg * 10;
      if (spice !== 'Any' && p.spiceLevel.toLowerCase() === spice.toLowerCase()) score += 25;
      if (q) {
        const hay = `${p.name} ${p.description} ${p.category} ${p.spiceLevel} ${(p.tags || []).join(' ')}`.toLowerCase();
        q.split(/\s+/).forEach((word) => {
          if (word.length > 2 && hay.includes(word)) score += 15;
        });
      }
      if (p.featured) score += 5;
      return { product: p, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const summary =
    scored.length > 0
      ? `Based on your craving${mood ? ` ("${mood}")` : ''} and ${spice === 'Any' ? 'any flavor' : spice} preference, here are your top ${scored.length} real-time picks:`
      : 'No snacks matched that exact filter—try increasing your budget or choosing Any flavor!';

  res.json({
    summary,
    recommendations: scored.map((s) => s.product),
  });
});

app.post('/api/ai/generate-copy', (req, res) => {
  const { name = 'Artisan Snack', category = 'Chips & Crisps', spiceLevel = 'Medium' } = req.body;
  const templates = {
    Fiery: `Bold, fiery, and irresistibly crunchy—${name} brings an authentic chili-kissed punch to every handful.`,
    Sweet: `Velvety, indulgent, and handcrafted in small batches—${name} is your ultimate sweet escape.`,
    Savory: `Slow-crafted for deep umami richness and crisp texture—${name} elevates everyday snacking.`,
    Mild: `Light, zesty, and wonderfully crisp—${name} delivers clean, vibrant flavor in every bite.`,
    Medium: `Perfectly balanced spices and signature crunch—${name} is crafted for sharing or solo cravings.`,
  };

  const suggestedTags = [
    category.split('&')[0].trim(),
    spiceLevel === 'Fiery' ? 'Spicy Kick' : spiceLevel === 'Sweet' ? 'Sweet Craving' : 'Small Batch',
    'Freshly Packed',
  ];

  res.json({
    description: templates[spiceLevel] || templates.Medium,
    tags: suggestedTags,
    promoLine: `✨ Fresh Drop: Try our ${name} (${spiceLevel}) — rated by real snack lovers!`,
  });
});

app.post('/api/ai/suggest-theme', (req, res) => {
  const { vibe = 'artisanal-spice' } = req.body;
  const presets = {
    'artisanal-spice': {
      presetId: 'artisanal-spice',
      primaryColor: '#e85d04',
      secondaryColor: '#ffb703',
      surfaceStyle: 'warm',
      cardStyle: 'elevated',
      heroTitle: 'Snack Boldly. Delivered Live.',
      tagline: 'Artisanal Snacks, Real-Time Freshness',
    },
    'midnight-crunch': {
      presetId: 'midnight-crunch',
      primaryColor: '#ff4d6d',
      secondaryColor: '#7209b7',
      surfaceStyle: 'dark',
      cardStyle: 'glass',
      heroTitle: 'Late-Night Cravings, Satisfied Live.',
      tagline: 'Midnight Munchies & Gourmet Crunch',
    },
    'matcha-garden': {
      presetId: 'matcha-garden',
      primaryColor: '#2d6a4f',
      secondaryColor: '#95d5b2',
      surfaceStyle: 'pastel',
      cardStyle: 'minimal',
      heroTitle: 'Clean Crunch. Wholesome Joy.',
      tagline: 'Roasted, Guilt-Free & Farm-Fresh',
    },
    'festive-gold': {
      presetId: 'festive-gold',
      primaryColor: '#9b2226',
      secondaryColor: '#ee9b00',
      surfaceStyle: 'warm',
      cardStyle: 'elevated',
      heroTitle: 'Celebrate Every Bite Together.',
      tagline: 'Royal Namkeen, Sweets & Gift Boxes',
    },
  };

  res.json(presets[vibe] || presets['artisanal-spice']);
});

server.listen(PORT, () => {
  console.log(`🍿 Snacks Sales real-time server running on http://localhost:${PORT}`);
});
