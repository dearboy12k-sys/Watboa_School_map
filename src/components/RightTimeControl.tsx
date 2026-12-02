import React from 'react';
import { Moon, Sun, Sunrise } from 'lucide-react';

interface RightTimeControlProps {
  timeOfDay: number; // 0 .. 24
  onChangeTime: (value: number) => void;
}

function formatTimeThai(hourFloat: number): { clock: string; period: string; isNight: boolean } {
  const normalized = ((hourFloat % 24) + 24) % 24;
  const hrs = Math.floor(normalized);
  const mins = Math.round((normalized - hrs) * 60) % 60;
  const clock = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')} น.`;

  let period = 'กลางวัน';
  let isNight = false;
  if (normalized >= 5.5 && normalized < 8.5) {
    period = 'ยามเช้า';
  } else if (normalized >= 8.5 && normalized < 16.5) {
    period = 'กลางวัน';
  } else if (normalized >= 16.5 && normalized < 19.2) {
    period = 'ยามเย็น';
  } else {
    period = 'กลางคืน';
    isNight = true;
  }

  return { clock, period, isNight };
}

export const RightTimeControl: React.FC<RightTimeControlProps> = ({
  timeOfDay,
  onChangeTime,
}) => {
  const { clock, period, isNight } = formatTimeThai(timeOfDay);

  return (
    <aside
      aria-label="แถบปรับเวลากลางวันและกลางคืน"
      className="fixed top-20 right-4 z-40 w-52 rounded-2xl bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-xl p-3.5 space-y-3"
    >
      {/* Header & Live Time Readout */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {isNight ? (
            <Moon className="w-4 h-4 text-indigo-400 shrink-0" />
          ) : timeOfDay >= 16.5 ? (
            <Sunrise className="w-4 h-4 text-orange-500 shrink-0" />
          ) : (
            <Sun className="w-4 h-4 text-amber-500 shrink-0" />
          )}
          <span className="text-xs font-semibold truncate">ช่วงเวลา</span>
        </div>
        <span className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
          {clock}
        </span>
      </div>

      {/* Period Sub-label */}
      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span>สถานะแสง</span>
        <span className="font-medium text-slate-700 dark:text-slate-200">
          {period} {isNight ? '· เปิดไฟอาคาร/ถนน' : ''}
        </span>
      </div>

      {/* Time Slider Track */}
      <div className="space-y-1.5">
        <div className="relative flex items-center h-6">
          <div
            className="w-full h-2.5 rounded-full pointer-events-none"
            style={{
              background:
                'linear-gradient(90deg, #0f172a 0%, #312e81 18%, #fb923c 30%, #38bdf8 50%, #fb923c 72%, #1e1b4b 85%, #0f172a 100%)',
            }}
          />
          <input
            type="range"
            min={0}
            max={24}
            step={0.25}
            value={timeOfDay}
            onChange={(e) => onChangeTime(parseFloat(e.target.value))}
            aria-label="ปรับเวลากลางวันและกลางคืน"
            className="time-slider absolute inset-0 w-full h-full"
          />
        </div>
        <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
          <span>00:00</span>
          <span>12:00</span>
          <span>24:00</span>
        </div>
      </div>

      {/* Quick Presets */}
      <div className="grid grid-cols-3 gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={() => onChangeTime(11)}
          className={`py-1.5 px-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            timeOfDay >= 8 && timeOfDay < 16.5
              ? 'bg-amber-500 text-slate-950 shadow-sm'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          กลางวัน
        </button>
        <button
          type="button"
          onClick={() => onChangeTime(17.5)}
          className={`py-1.5 px-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            timeOfDay >= 16.5 && timeOfDay < 19.2
              ? 'bg-orange-500 text-white shadow-sm'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          เย็น
        </button>
        <button
          type="button"
          onClick={() => onChangeTime(21.5)}
          className={`py-1.5 px-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            timeOfDay >= 19.2 || timeOfDay < 5.5
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          กลางคืน
        </button>
      </div>
    </aside>
  );
};
