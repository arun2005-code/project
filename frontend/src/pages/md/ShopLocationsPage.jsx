import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { MapPin, Users, UserCheck, Clock, UserX, FileDown, Lock, Navigation } from 'lucide-react';
import { dashboardService, reportService } from '../../services/hrmsService';
import { useAuth } from '../../context/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ShopMapModal } from '../../components/common/ShopMapModal';
import { todayISO, formatDate } from '../../utils/constants';
import { extractErrorMessage } from '../../services/api';

export function ShopLocationsPage() {
  const { isMD } = useAuth();
  const [date, setDate] = useState(todayISO());
  const [downloadingShop, setDownloadingShop] = useState('');
  const [mapShop, setMapShop] = useState(null);

  const { data, loading } = useAsync(() => dashboardService.getShops(date), [date]);
  const shops = data?.data || [];

  const handleShopPDF = async (shopName) => {
    setDownloadingShop(shopName);
    try {
      await reportService.downloadPDF({
        reportType: 'all_daily_summary',
        startDate: date,
        endDate: date,
        shop: shopName,
      });
      toast.success(`Downloaded Daily Summary PDF for ${shopName}`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setDownloadingShop('');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="All Shops & Branch Locations"
        subtitle={`Directory of all ${shops.length} distinct shop locations and live status (${formatDate(date)})`}
        actions={
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="input-field w-auto py-2"
          />
        }
      />

      {loading ? (
        <LoadingSpinner label="Loading shop locations..." />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {shops.map((sh) => (
            <div
              key={sh.shop}
              className={`card flex flex-col justify-between p-5 transition ${
                sh.inScope ? 'hover:shadow-card-hover border-brand-200/80' : 'opacity-80 bg-slate-50/70'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 border border-brand-100">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="inline-block rounded bg-brand-100 px-2 py-0.5 font-mono text-[10px] font-bold text-brand-800">
                        {sh.code}
                      </span>
                      <h3 className="mt-1 text-base font-bold text-slate-900">{sh.shop}</h3>
                    </div>
                  </div>
                  {!sh.inScope && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      <Lock className="h-3 w-3" /> Other Shop
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setMapShop(sh)}
                  className="mt-3 w-full rounded-xl bg-pink-50/70 px-3 py-2 text-left text-xs font-medium text-slate-700 border border-pink-200/80 transition hover:bg-pink-100/80 hover:border-pink-300 group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="line-clamp-2">{sh.location}</span>
                    <span className="shrink-0 inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-[10px] font-bold text-pink-700 shadow-sm group-hover:bg-pink-600 group-hover:text-white transition">
                      <Navigation className="h-3 w-3" /> Map
                    </span>
                  </div>
                  {sh.gps && (
                    <p className="mt-1 font-mono text-[10px] text-rose-600">
                      GPS: {sh.gps.lat.toFixed(4)}° N, {sh.gps.lng.toFixed(4)}° E (Click to view map)
                    </p>
                  )}
                </button>

                {sh.inScope ? (
                  <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                    <div className="rounded-lg bg-brand-50/70 p-2">
                      <Users className="mx-auto h-3.5 w-3.5 text-brand-700" />
                      <p className="mt-1 text-sm font-extrabold text-slate-900">{sh.totalEmployees}</p>
                      <p className="text-[10px] font-semibold text-slate-500">Staff</p>
                    </div>
                    <div className="rounded-lg bg-emerald-50 p-2">
                      <UserCheck className="mx-auto h-3.5 w-3.5 text-emerald-700" />
                      <p className="mt-1 text-sm font-extrabold text-emerald-800">{sh.present}</p>
                      <p className="text-[10px] font-semibold text-emerald-700">Present</p>
                    </div>
                    <div className="rounded-lg bg-amber-50 p-2">
                      <Clock className="mx-auto h-3.5 w-3.5 text-amber-700" />
                      <p className="mt-1 text-sm font-extrabold text-amber-800">{sh.late}</p>
                      <p className="text-[10px] font-semibold text-amber-700">Late</p>
                    </div>
                    <div className="rounded-lg bg-rose-50 p-2">
                      <UserX className="mx-auto h-3.5 w-3.5 text-rose-700" />
                      <p className="mt-1 text-sm font-extrabold text-rose-800">{sh.absent}</p>
                      <p className="text-[10px] font-semibold text-rose-700">Absent</p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-xs italic text-slate-500">
                    Access restricted to {isMD ? 'MD' : 'this branch Admin'} only.
                  </p>
                )}
              </div>

              {sh.inScope && (
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-xs text-slate-500">
                    Daily Reports: <strong className="text-slate-900">{sh.reportsSubmitted}/{sh.totalEmployees}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleShopPDF(sh.shop)}
                    disabled={downloadingShop === sh.shop}
                    className="btn-primary py-1.5 px-3 text-xs"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    {downloadingShop === sh.shop ? 'PDF...' : 'Shop PDF'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ShopMapModal
        shop={mapShop}
        isOpen={Boolean(mapShop)}
        onClose={() => setMapShop(null)}
      />
    </div>
  );
}
