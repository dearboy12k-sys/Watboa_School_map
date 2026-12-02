import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Compass, Eye, EyeOff, RotateCcw, X } from 'lucide-react';
import { LeftMenu } from './components/LeftMenu';
import { RightTimeControl } from './components/RightTimeControl';
import { SchoolMapCanvas } from './components/SchoolMapCanvas';
import { MAP_LOCATIONS } from './school/mapData';

export default function App() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [timeOfDay, setTimeOfDay] = useState<number>(11.0); // Start in bright sunny morning/day
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [resetSignal, setResetSignal] = useState<number>(0);

  const isNight = timeOfDay >= 19.2 || timeOfDay < 5.5;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isNight);
  }, [isNight]);

  const selectedIndex = useMemo(
    () => (selectedId ? MAP_LOCATIONS.findIndex((l) => l.id === selectedId) : -1),
    [selectedId]
  );

  const selectedLocation = selectedIndex >= 0 ? MAP_LOCATIONS[selectedIndex] : null;

  const handleResetOverview = useCallback(() => {
    setSelectedId(null);
    setResetSignal((s) => s + 1);
  }, []);

  const handleSelectPrev = useCallback(() => {
    if (selectedIndex < 0) {
      setSelectedId(MAP_LOCATIONS[0].id);
      return;
    }
    const prevIdx = (selectedIndex - 1 + MAP_LOCATIONS.length) % MAP_LOCATIONS.length;
    setSelectedId(MAP_LOCATIONS[prevIdx].id);
  }, [selectedIndex]);

  const handleSelectNext = useCallback(() => {
    if (selectedIndex < 0) {
      setSelectedId(MAP_LOCATIONS[0].id);
      return;
    }
    const nextIdx = (selectedIndex + 1) % MAP_LOCATIONS.length;
    setSelectedId(MAP_LOCATIONS[nextIdx].id);
  }, [selectedIndex]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-sky-200 dark:bg-slate-950">
      {/* Full-Viewport 3D Interactive School Map */}
      <SchoolMapCanvas
        selectedId={selectedId}
        onSelectLocation={setSelectedId}
        timeOfDay={timeOfDay}
        showLabels={showLabels}
        resetSignal={resetSignal}
      />

      {/* Top Header Bar */}
      <header className="fixed top-3 left-4 right-4 z-40 flex items-center justify-between gap-4 px-4 py-2.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-lg">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
            <Compass className="w-4 h-4" />
          </div>
          <h1 className="text-sm sm:text-base font-bold tracking-tight truncate">
            โรงเรียนวัดบ่อ (นันทวิทยา) นครปากเกร็ด ๑
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            {showLabels ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{showLabels ? 'ซ่อนป้ายชื่อ' : 'แสดงป้ายชื่อ'}</span>
          </button>

          <button
            type="button"
            onClick={handleResetOverview}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap shadow-sm"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ภาพรวม</span>
          </button>
        </div>
      </header>

      {/* Left Menu: Select Buildings & Zones */}
      <LeftMenu
        selectedId={selectedId}
        onSelectLocation={setSelectedId}
        onResetOverview={handleResetOverview}
      />

      {/* Right Control: Day / Night Time Slider */}
      <RightTimeControl timeOfDay={timeOfDay} onChangeTime={setTimeOfDay} />

      {/* Bottom Location Detail Card or Controls Helper */}
      <div className="pointer-events-none fixed bottom-4 left-0 right-0 z-40 flex justify-center px-4">
        {selectedLocation ? (
          <div className="pointer-events-auto w-full max-w-md rounded-2xl bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span
                    className="inline-block w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: selectedLocation.accentColor }}
                  />
                  <span>{selectedLocation.zoneLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {selectedIndex + 1} / {MAP_LOCATIONS.length}
                  </span>
                </div>
                <h3 className="text-base font-bold mt-0.5 truncate">{selectedLocation.name}</h3>
              </div>

              <button
                type="button"
                onClick={handleResetOverview}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                aria-label="ปิดรายละเอียดและกลับภาพรวม"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              {selectedLocation.description}
            </p>

            <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-800">
              <button
                type="button"
                onClick={handleSelectPrev}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>ก่อนหน้า</span>
              </button>

              <button
                type="button"
                onClick={handleResetOverview}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                มุมมองภาพรวม
              </button>

              <button
                type="button"
                onClick={handleSelectNext}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>ถัดไป</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="px-4 py-2 rounded-xl bg-white/90 dark:bg-slate-900/90 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 shadow-md text-xs text-center">
            ลากเพื่อหมุน 360° · เลื่อนลูกกลิ้งเพื่อซูม · คลิกขวาเพื่อเลื่อนมุมมอง · คลิกป้ายชื่อหรืออาคารเพื่อซูมเข้าไปดู
          </div>
        )}
      </div>
    </div>
  );
}
