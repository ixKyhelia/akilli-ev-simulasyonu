import React from 'react';
import {
  X,
  Video,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { SECURITY_CAMERAS, CameraId } from '../config/villaConfig';
import { DAY_NAMES } from '../config/routineSchedule';
import { useVillaStore } from '../store/useVillaStore';

function formatFullClock(hourFloat: number): string {
  const totalSec = Math.floor(((hourFloat % 24) + 24) % 24 * 3600);
  const hh = Math.floor(totalSec / 3600);
  const mm = Math.floor((totalSec % 3600) / 60);
  const ss = totalSec % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export const CctvOverlay: React.FC = () => {
  const activeCctv = useVillaStore((s) => s.activeCctv);
  const cctvPan = useVillaStore((s) => s.cctvPan);
  const cctvTilt = useVillaStore((s) => s.cctvTilt);
  const setActiveCctv = useVillaStore((s) => s.setActiveCctv);
  const adjustCctvPtz = useVillaStore((s) => s.adjustCctvPtz);
  const resetCctvPtz = useVillaStore((s) => s.resetCctvPtz);
  const sidebarOpen = useVillaStore((s) => s.sidebarOpen);
  const hour = useVillaStore((s) => s.villaState.time.hour);
  const dayOfWeek = useVillaStore((s) => s.villaState.time.dayOfWeek);

  if (activeCctv === 'none') return null;

  const cam = SECURITY_CAMERAS[activeCctv];
  const dayName = (DAY_NAMES[dayOfWeek] ?? 'Pazartesi').toUpperCase();
  const isNightVision = hour >= 20 || hour < 6;
  const camTitle = cam.label.replace(/^CAM (\d)/, 'CAM 0$1').toUpperCase();
  const panDeg = Math.round((cctvPan * 180) / Math.PI);
  const tiltDeg = Math.round((cctvTilt * 180) / Math.PI);
  const stepRad = (10 * Math.PI) / 180;

  return (
    <div
      className={`fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 pt-16 transition-[padding] duration-300 ${
        sidebarOpen ? 'sm:pr-[415px]' : 'pr-14'
      }`}
    >
      {/* Night Vision IR tint (20:00 - 06:00) */}
      {isNightVision && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'rgba(16, 48, 34, 0.22)',
            backdropFilter: 'grayscale(45%) contrast(1.08)',
          }}
        />
      )}

      {/* Subtle horizontal CCTV scanlines */}
      <div
        className="absolute inset-0 pointer-events-none opacity-25"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 4px)',
        }}
      />

      {/* Edge dark vignette */}
      <div
        className="absolute inset-0 pointer-events-none opacity-65"
        style={{
          background:
            'radial-gradient(circle at center, transparent 54%, rgba(2, 6, 23, 0.78) 100%)',
        }}
      />

      {/* 4 Viewfinder Corner Brackets */}
      <div className="relative flex-1 flex flex-col justify-between p-2 pointer-events-none">
        <div className="pointer-events-none fixed top-16 left-5 w-6 h-6 border-t-2 border-l-2 border-white/55" />
        <div
          className={`pointer-events-none fixed top-16 w-6 h-6 border-t-2 border-r-2 border-white/55 transition-[right] duration-300 ${
            sidebarOpen ? 'sm:right-[418px] right-5' : 'right-16'
          }`}
        />
        <div className="pointer-events-none fixed bottom-4 left-5 w-6 h-6 border-b-2 border-l-2 border-white/55" />
        <div
          className={`pointer-events-none fixed bottom-4 w-6 h-6 border-b-2 border-r-2 border-white/55 transition-[right] duration-300 ${
            sidebarOpen ? 'sm:right-[418px] right-5' : 'right-16'
          }`}
        />

        {/* Top HUD Row */}
        <div className="relative flex items-start justify-between gap-2">
          <div className="bg-slate-950/65 backdrop-blur-md border border-white/15 rounded-xl px-3.5 py-2 pointer-events-none">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-red-400 tracking-widest">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shadow-[0_0_10px_#ef4444]" />
                REC
              </span>
              <span className="text-slate-500">•</span>
              <span className="font-mono text-xs font-semibold text-slate-100">{camTitle}</span>
              {isNightVision && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 font-mono text-[10px] font-bold text-emerald-300">
                  IR: ON
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">{cam.description}</p>
          </div>

          <div className="flex items-center gap-2 pointer-events-auto">
            <div className="bg-slate-950/65 backdrop-blur-md border border-white/15 rounded-xl px-3.5 py-2 font-mono text-xs text-slate-100 flex items-center gap-2 pointer-events-none">
              <span className={isNightVision ? 'text-emerald-300' : 'text-sky-300'}>
                {dayName} • {formatFullClock(hour)}
              </span>
              <span className="text-slate-500">|</span>
              <span className="text-[11px] text-slate-300">1080p • 30 FPS</span>
            </div>
            <button
              onClick={() => setActiveCctv('none')}
              className="bg-rose-500/85 hover:bg-rose-500 text-white rounded-xl px-3 py-2 text-xs font-medium flex items-center gap-1.5 transition shadow-lg"
            >
              <X className="w-3.5 h-3.5" />
              <span>Kameradan Çık</span>
            </button>
          </div>
        </div>

        {/* Bottom PTZ Controls + Quick Camera Switcher */}
        <div className="relative flex items-end justify-between gap-3">
          {/* Compact PTZ Pad */}
          <div className="glass-panel rounded-xl p-2 pointer-events-auto flex items-center gap-2.5">
            <div className="grid grid-cols-3 gap-1">
              <div />
              <button
                onClick={() => adjustCctvPtz(0, stepRad)}
                title="Yukarı Çevir"
                className="w-6 h-6 rounded bg-white/10 hover:bg-sky-500 hover:text-slate-950 flex items-center justify-center text-slate-200 transition"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <div />
              <button
                onClick={() => adjustCctvPtz(-stepRad, 0)}
                title="Sola Çevir"
                className="w-6 h-6 rounded bg-white/10 hover:bg-sky-500 hover:text-slate-950 flex items-center justify-center text-slate-200 transition"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={resetCctvPtz}
                title="Açıyı Sıfırla"
                className="w-6 h-6 rounded bg-white/10 hover:bg-amber-400 hover:text-slate-950 flex items-center justify-center text-slate-300 transition"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
              <button
                onClick={() => adjustCctvPtz(stepRad, 0)}
                title="Sağa Çevir"
                className="w-6 h-6 rounded bg-white/10 hover:bg-sky-500 hover:text-slate-950 flex items-center justify-center text-slate-200 transition"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <div />
              <button
                onClick={() => adjustCctvPtz(0, -stepRad)}
                title="Aşağı Çevir"
                className="w-6 h-6 rounded bg-white/10 hover:bg-sky-500 hover:text-slate-950 flex items-center justify-center text-slate-200 transition"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <div />
            </div>

            <div className="text-[10px] font-mono text-slate-300 leading-tight pr-1">
              <div className="text-sky-400 font-semibold">PTZ KONTROL</div>
              <div>Yatay: {panDeg > 0 ? `+${panDeg}` : panDeg}°</div>
              <div>Dikey: {tiltDeg > 0 ? `+${tiltDeg}` : tiltDeg}°</div>
              <div className="text-slate-400 mt-0.5">Fareyle sürükle</div>
            </div>
          </div>

          {/* Camera Switcher */}
          <div className="glass-panel rounded-xl p-1 flex items-center gap-1 pointer-events-auto">
            {(Object.keys(SECURITY_CAMERAS) as CameraId[]).map((id) => {
              const c = SECURITY_CAMERAS[id];
              const active = activeCctv === id;
              return (
                <button
                  key={id}
                  onClick={() => setActiveCctv(id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono flex items-center gap-1.5 transition ${
                    active
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Video className="w-3 h-3" />
                  <span>{c.shortName}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden lg:block w-[120px]" />
        </div>
      </div>
    </div>
  );
};
