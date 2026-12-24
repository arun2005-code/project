import React from 'react';
import { MapPin, Navigation, ExternalLink } from 'lucide-react';
import { Modal } from './Modal';
import { SHOP_LOCATIONS, SHOP_GPS } from '../../utils/constants';

export function ShopMapModal({ shop, isOpen, onClose }) {
  if (!shop) return null;

  const shopName = typeof shop === 'string' ? shop : shop.shop;
  const location = (typeof shop === 'object' && shop.location) || SHOP_LOCATIONS[shopName] || shopName;
  const gps = (typeof shop === 'object' && shop.gps) || SHOP_GPS[shopName] || { lat: 13.0418, lng: 80.2341 };

  const delta = 0.012;
  const bbox = `${gps.lng - delta}%2C${gps.lat - delta}%2C${gps.lng + delta}%2C${gps.lat + delta}`;
  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${gps.lat}%2C${gps.lng}`;
  const googleMapsUrl = `https://www.google.com/maps?q=${gps.lat},${gps.lng}`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={shopName}
      subtitle={location}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-pink-200 bg-pink-50/70 p-3.5">
          <div className="flex items-center gap-2.5 text-xs">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-pink-600 shadow-sm border border-pink-200">
              <Navigation className="h-4 w-4" />
            </div>
            <div>
              <p className="font-bold text-slate-900">GPS Coordinates</p>
              <p className="font-mono text-rose-700">
                {gps.lat.toFixed(4)}° N, {gps.lng.toFixed(4)}° E
              </p>
            </div>
          </div>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary py-2 px-3.5 text-xs"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Open in Google Maps
          </a>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-inner">
          <iframe
            title={`Map for ${shopName}`}
            src={osmEmbedUrl}
            className="h-80 w-full border-0"
            loading="lazy"
          />
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-pink-600" /> {location}
          </span>
          <button type="button" onClick={onClose} className="btn-secondary py-1.5 px-3 text-xs">
            Close Map
          </button>
        </div>
      </div>
    </Modal>
  );
}
