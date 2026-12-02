import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Compass, MapPin, Search, X } from 'lucide-react';
import { MAP_LOCATIONS, ZONES, ZoneKey } from '../school/mapData';

interface LeftMenuProps {
  selectedId: string | null;
  onSelectLocation: (id: string) => void;
  onResetOverview: () => void;
}

export const LeftMenu: React.FC<LeftMenuProps> = ({
  selectedId,
  onSelectLocation,
  onResetOverview,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState('');
  const [openZones, setOpenZones] = useState<Record<ZoneKey, boolean>>({
    front: true,
    center: true,
    left: true,
    right: true,
    top: true,
  });

  const filteredLocations = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MAP_LOCATIONS;
    return MAP_LOCATIONS.filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        loc.shortName.toLowerCase().includes(q) ||
        loc.zoneLabel.toLowerCase().includes(q)
    );
  }, [query]);

  const toggleZone = (zone: ZoneKey) => {
    setOpenZones((prev) => ({ ...prev, [zone]: !prev[zone] }));
  };

  if (collapsed) {
    return (
      <div className="fixed top-20 left-4 z-40">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-lg text-sm font-semibold hover:bg-amber-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          aria-label="เปิดเมนูสถานที่"
        >
          <MapPin className="w-4 h-4 text-amber-500 shrink-0" />
          <span>รายการอาคาร</span>
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="เมนูเลือกอาคารและสถานที่"
      className="fixed top-20 left-4 bottom-4 z-40 w-72 max-w-[calc(100vw-2rem)] flex flex-col rounded-2xl bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="w-4 h-4 text-amber-500 shrink-0" />
          <h2 className="text-sm font-semibold truncate">อาคารและสถานที่ ({MAP_LOCATIONS.length})</h2>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title="ซ่อนเมนูด้านซ้าย"
          aria-label="ซ่อนเมนูด้านซ้าย"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Overview & Search */}
      <div className="p-3 space-y-2.5 border-b border-slate-200/70 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={onResetOverview}
          className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            selectedId === null
              ? 'bg-amber-500 text-slate-950 shadow-sm'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-amber-100 dark:hover:bg-slate-700'
          }`}
        >
          <Compass className="w-4 h-4 shrink-0" />
          <span>ภาพรวมโรงเรียนทั้งหมด</span>
        </button>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาชื่ออาคารหรือโซน..."
            className="w-full pl-8 pr-8 py-1.5 rounded-lg text-xs bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder-slate-400 border border-transparent focus:border-amber-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              aria-label="ล้างคำค้นหา"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Grouped Locations List */}
      <div className="flex-1 overflow-y-auto map-scroll p-2.5 space-y-2">
        {ZONES.map((zone) => {
          const items = filteredLocations.filter((l) => l.zone === zone.key);
          if (items.length === 0) return null;
          const isOpen = query.trim().length > 0 ? true : openZones[zone.key];

          return (
            <div key={zone.key} className="rounded-xl bg-slate-50/90 dark:bg-slate-800/60 overflow-hidden">
              <button
                type="button"
                onClick={() => toggleZone(zone.key)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 truncate">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: zone.dotColor }}
                  />
                  <span className="truncate">{zone.label}</span>
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums shrink-0 ml-2">
                  {items.length}
                </span>
              </button>

              {isOpen && (
                <div className="px-1.5 pb-1.5 space-y-0.5">
                  {items.map((loc) => {
                    const active = selectedId === loc.id;
                    return (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => onSelectLocation(loc.id)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors flex items-center gap-2 cursor-pointer ${
                          active
                            ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700/80 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: active ? '#0f172a' : loc.accentColor }}
                        />
                        <span className="truncate">{loc.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {filteredLocations.length === 0 && (
          <div className="py-8 text-center text-xs text-slate-400">
            ไม่พบสถานที่ที่ค้นหา
          </div>
        )}
      </div>
    </aside>
  );
};
