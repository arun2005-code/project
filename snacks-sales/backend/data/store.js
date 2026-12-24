import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, 'db.json');

const DEFAULT_DATA = {
  theme: {
    storeName: 'Naveen Snacks',
    tagline: 'Sari Parthu Vangavum • 100% Taste is Best',
    heroTitle: '100% Pure Taste. Sari Parthu Vangavum.',
    heroSubtitle:
      'Authentic, freshly fried South Indian snacks from Naveen Snacks — Poonthamalli Street, Aalagulam. Check quality, taste the tradition, and track your order live.',
    promoTicker:
      '✨ NAVEEN SNACKS • Sari Parthu Vangavum • 100% Taste is Best • Fresh Meechar, Karapoonthi, Thengapaal Muruku & Butter Muruku • 📍 Poonthamalli Street, Aalagulam',
    address: 'Naveen Snacks, Poonthamalli Street, Aalagulam',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Poonthamalli+Street+Aalagulam',
    mapEmbedUrl:
      'https://maps.google.com/maps?q=Poonthamalli%20Street%2C%20Aalagulam&t=&z=14&ie=UTF8&iwloc=&output=embed',
    presetId: 'artisanal-spice',
    primaryColor: '#d9480f',
    secondaryColor: '#f59f00',
    surfaceStyle: 'warm',
    cardStyle: 'elevated',
    showRatings: true,
    showStockBadge: true,
  },
  products: [
    {
      id: 'ns-1',
      name: 'Meechar (Special Mixture)',
      category: 'Mixture & Boondi',
      price: 120,
      originalPrice: 145,
      weight: '250g',
      stock: 50,
      spiceLevel: 'Medium',
      tags: ['100% Taste', 'Bestseller', 'Fresh Batch'],
      description:
        'Crispy golden sev, crunchy boondi, roasted peanuts, and fragrant curry leaves tossed in Naveen Snacks signature spice blend.',
      emoji: '🥣',
      accentColor: '#d9480f',
      featured: true,
      ratingAvg: 4.9,
      ratingCount: 2,
      reviews: [
        {
          id: 'rev-101',
          author: 'Karthik R.',
          rating: 5,
          comment: '100% authentic taste! Very fresh and crispy.',
          createdAt: '2026-12-23T10:15:00.000Z',
        },
        {
          id: 'rev-102',
          author: 'Divya S.',
          rating: 5,
          comment: 'Sari parthu vangalam—best meechar in Aalagulam!',
          createdAt: '2026-12-23T16:40:00.000Z',
        },
      ],
    },
    {
      id: 'ns-2',
      name: 'Karapoonthi',
      category: 'Mixture & Boondi',
      price: 110,
      originalPrice: 130,
      weight: '250g',
      stock: 45,
      spiceLevel: 'Fiery',
      tags: ['Spicy Crunch', '100% Taste'],
      description:
        'Golden gram-flour pearls fried to airy crispness with crushed garlic, red chili, and crispy curry leaves.',
      emoji: '🌶️',
      accentColor: '#e03131',
      featured: true,
      ratingAvg: 4.8,
      ratingCount: 1,
      reviews: [
        {
          id: 'rev-103',
          author: 'Suresh M.',
          rating: 5,
          comment: 'Perfect spice and garlic aroma, zero excess oil.',
          createdAt: '2026-12-22T18:20:00.000Z',
        },
      ],
    },
    {
      id: 'ns-3',
      name: 'Seeval',
      category: 'Seeval Specials',
      price: 115,
      originalPrice: 140,
      weight: '250g',
      stock: 40,
      spiceLevel: 'Savory',
      tags: ['Crispy Ribbons', 'Traditional'],
      description:
        'Delicate, wafer-thin ribbon pakoda crafted with rice flour and gram flour for an unforgettable melt-in-mouth crunch.',
      emoji: '🥨',
      accentColor: '#e67700',
      featured: false,
      ratingAvg: 4.8,
      ratingCount: 1,
      reviews: [
        {
          id: 'rev-104',
          author: 'Lakshmi V.',
          rating: 5,
          comment: 'Light, crisp, and tastes just like homemade seeval.',
          createdAt: '2026-12-22T11:10:00.000Z',
        },
      ],
    },
    {
      id: 'ns-4',
      name: 'Melagu Seeval (Pepper Seeval)',
      category: 'Seeval Specials',
      price: 125,
      originalPrice: 150,
      weight: '250g',
      stock: 38,
      spiceLevel: 'Fiery',
      tags: ['Black Pepper', '100% Taste'],
      description:
        'Classic crispy seeval infused with freshly cracked Tellicherry black pepper and aromatic jeera for a warm spicy kick.',
      emoji: '✨',
      accentColor: '#5c3d2e',
      featured: true,
      ratingAvg: 4.9,
      ratingCount: 1,
      reviews: [
        {
          id: 'rev-105',
          author: 'Arun P.',
          rating: 5,
          comment: 'The black pepper punch is amazing with evening tea!',
          createdAt: '2026-12-23T19:05:00.000Z',
        },
      ],
    },
    {
      id: 'ns-5',
      name: 'Muruku (Traditional Hand-Spun)',
      category: 'Muruku Specials',
      price: 120,
      originalPrice: 145,
      weight: '250g',
      stock: 60,
      spiceLevel: 'Savory',
      tags: ['Handmade', '100% Taste', 'Bestseller'],
      description:
        'Hand-twisted spiral murukku made from stone-ground rice & urad dal with sesame seeds and hing.',
      emoji: '🍥',
      accentColor: '#f59f00',
      featured: true,
      ratingAvg: 5.0,
      ratingCount: 1,
      reviews: [
        {
          id: 'rev-106',
          author: 'Meena K.',
          rating: 5,
          comment: 'Super crunchy and fresh! Kids finished the whole pack.',
          createdAt: '2026-12-23T15:00:00.000Z',
        },
      ],
    },
    {
      id: 'ns-6',
      name: 'Thengapaal Muruku',
      category: 'Muruku Specials',
      price: 135,
      originalPrice: 160,
      weight: '250g',
      stock: 35,
      spiceLevel: 'Mild',
      tags: ['Coconut Milk', 'Rich & Crisp'],
      description:
        'Signature murukku kneaded with fresh, creamy coconut milk (thengai paal) for a rich aroma and delicate, flaky crunch.',
      emoji: '🥥',
      accentColor: '#2b8a3e',
      featured: true,
      ratingAvg: 4.9,
      ratingCount: 1,
      reviews: [
        {
          id: 'rev-107',
          author: 'Priya N.',
          rating: 5,
          comment: 'You can taste the real coconut milk in every bite!',
          createdAt: '2026-12-23T12:30:00.000Z',
        },
      ],
    },
    {
      id: 'ns-7',
      name: 'Butter Muruku',
      category: 'Muruku Specials',
      price: 130,
      originalPrice: 155,
      weight: '250g',
      stock: 42,
      spiceLevel: 'Mild',
      tags: ['Pure Butter', 'Melt-in-Mouth'],
      description:
        'Rich, golden butter murukku that melts in your mouth—crafted with pure farm butter, jeera, and premium rice flour.',
      emoji: '🧈',
      accentColor: '#fab005',
      featured: true,
      ratingAvg: 4.9,
      ratingCount: 1,
      reviews: [
        {
          id: 'rev-108',
          author: 'Vignesh T.',
          rating: 5,
          comment: 'Soft crunch and rich buttery flavor. Best quality!',
          createdAt: '2026-12-23T17:45:00.000Z',
        },
      ],
    },
    {
      id: 'ns-8',
      name: 'Masal Kadalai (Masala Peanuts)',
      category: 'Peanuts & Omapodi',
      price: 105,
      originalPrice: 125,
      weight: '250g',
      stock: 55,
      spiceLevel: 'Medium',
      tags: ['Protein Crunch', '100% Taste'],
      description:
        'Whole roasted groundnuts coated in spiced gram-flour batter with ginger-garlic, fennel, and red chili.',
      emoji: '🥜',
      accentColor: '#a64b2a',
      featured: false,
      ratingAvg: 4.8,
      ratingCount: 1,
      reviews: [
        {
          id: 'rev-109',
          author: 'Ramesh B.',
          rating: 5,
          comment: 'Crisp coating and fresh peanuts inside. Zero stale nuts.',
          createdAt: '2026-12-22T20:00:00.000Z',
        },
      ],
    },
    {
      id: 'ns-9',
      name: 'Omapodi',
      category: 'Peanuts & Omapodi',
      price: 110,
      originalPrice: 135,
      weight: '250g',
      stock: 48,
      spiceLevel: 'Mild',
      tags: ['Ajwain Aroma', 'Tea-Time'],
      description:
        'Fine, golden strands of besan sev delicately flavored with roasted carom seeds (omam) for a soothing, crisp snack.',
      emoji: '🌾',
      accentColor: '#d97706',
      featured: false,
      ratingAvg: 4.8,
      ratingCount: 1,
      reviews: [
        {
          id: 'rev-110',
          author: 'Anitha R.',
          rating: 5,
          comment: 'Light, aromatic, and perfect for chaat or plain snacking.',
          createdAt: '2026-12-23T09:50:00.000Z',
        },
      ],
    },
  ],
  orders: [
    {
      id: 'SNK-1041',
      customerName: 'Saravanan K.',
      phone: '+91 98765 43210',
      address: 'Poonthamalli Street, Aalagulam',
      items: [
        { productId: 'ns-1', name: 'Meechar (Special Mixture)', price: 120, qty: 2, emoji: '🥣' },
        { productId: 'ns-6', name: 'Thengapaal Muruku', price: 135, qty: 1, emoji: '🥥' },
      ],
      subtotal: 375,
      deliveryFee: 40,
      total: 415,
      status: 'Preparing',
      paymentMethod: 'UPI / Instant',
      notes: 'Fresh batch please',
      createdAt: '2026-12-24T04:15:00.000Z',
      updatedAt: '2026-12-24T04:18:00.000Z',
    },
  ],
};

export function loadDb() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_DATA, null, 2), 'utf-8');
      return structuredClone(DEFAULT_DATA);
    }
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to load DB, using defaults:', err);
    return structuredClone(DEFAULT_DATA);
  }
}

export function saveDb(data) {
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}
