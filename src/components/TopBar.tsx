import React from 'react';
import {
  Building2,
  Layers,
  Home,
  Pause,
  LogOut,
  Wifi,
  WifiOff,
  Clock,
  Calendar,
  Thermometer,
  SunSnow,
} from 'lucide-react';
import { getAverageIndoorTemp, useVillaStore, ViewMode } from '../store/useVillaStore';
import { ROOM_CONFIGS, SEASON_CONFIGS, SEASON_ORDER } from '../config/villaConfig';
import { BASE_TIME_SPEED, DAY_NAMES } from '../config/routineSchedule';
import type { Season } from '../types/villa';

function formatHour(hourFloat: number): string {
  const totalMinutes = Math.floor(((hourFloat % 24) + 24) % 24 * 60);
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export const TopBar: React.FC = () => {
  const viewMode = useVillaStore((s) => s.viewMode);
  const activeCctv = useVillaStore((s) => s.activeCctv);
  const focusedRoomId = useVillaStore((s) => s.focusedRoomId);
  const setViewMode = useVillaStore((s) => s.setViewMode);
  const hour = useVillaStore((s) => s.villaState.time.hour);
  const dayOfWeek = useVillaStore((s) => s.villaState.time.dayOfWeek);
  const season = useVillaStore((s) => s.villaState.time.season);
  const setDayOfWeek = useVillaStore((s) => s.setDayOfWeek);
  const setSeason = useVillaStore((s) => s.setSeason);
  const hvac = useVillaStore((s) => s.villaState.hvac);
  const isPlaying = useVillaStore((s) => s.isPlaying);
  const setIsPlaying = useVillaStore((s) => s.setIsPlaying);
  const timeSpeed = useVillaStore((s) => s.timeSpeed);
  const setTimeSpeed = useVillaStore((s) => s.setTimeSpeed);
  const setManualHour = useVillaStore((s) => s.setManualHour);
  const logout = useVillaStore((s) => s.logout);
  const firebaseConnected = useVillaStore((s) => s.firebaseConnected);

  const avgIndoor = getAverageIndoorTemp(hvac.roomTemps);

  const views: Array<{ id: ViewMode; label: string; icon: React.ReactNode }> = [
    { id: 'exterior', label: 'Dış Görünüm', icon: <Home className="w-3.5 h-3.5" /> },
    { id: 'upper', label: 'Üst Kat', icon: <Building2 className="w-3.5 h-3.5" /> },
    { id: 'ground', label: 'Zemin Kat', icon: <Layers className="w-3.5 h-3.5" /> },
  ];

  return (
    <header className="fixed top-3 left-3 right-3 z-30 pointer-events-none flex flex-wrap items-center justify-between gap-2">
      {/* Left: 3 View Modes */}
      <div className="glass-panel pointer-events-auto rounded-xl p-1 flex items-center gap-1">
        {views.map((v) => {
          const active = activeCctv === 'none' && viewMode === v.id && !focusedRoomId;
          return (
            <button
              key={v.id}
              onClick={() => setViewMode(v.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
                active
                  ? 'bg-sky-500 text-slate-950 shadow-sm shadow-sky-500/30'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {v.icon}
              <span>{v.label}</span>
            </button>
          );
        })}

        {focusedRoomId && (
          <div className="ml-1 px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-400/30 text-[11px] text-sky-300 font-medium">
            Odak: {ROOM_CONFIGS[focusedRoomId].name}
          </div>
        )}
      </div>

      {/* Center: Compact Day & Season Picker, Live Clock, Play/Pause & Manual Time Slider */}
      <div className="glass-panel pointer-events-auto rounded-xl px-3 py-1.5 flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1.5 pr-2 border-r border-white/10">
          <Calendar className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
          <select
            value={dayOfWeek}
            onChange={(e) => setDayOfWeek(Number(e.target.value))}
            aria-label="Gün Seçimi"
            className="bg-slate-900/70 text-xs font-medium text-slate-100 rounded-md px-1.5 py-0.5 border border-white/10 focus:outline-none focus:border-sky-400 cursor-pointer"
          >
            {DAY_NAMES.map((name, idx) => (
              <option key={name} value={idx} className="bg-slate-900 text-slate-100">
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 pr-2 border-r border-white/10">
          <SunSnow className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <select
            value={season}
            onChange={(e) => setSeason(e.target.value as Season)}
            aria-label="Mevsim Seçimi"
            className="bg-slate-900/70 text-xs font-medium text-slate-100 rounded-md px-1.5 py-0.5 border border-white/10 focus:outline-none focus:border-sky-400 cursor-pointer"
          >
            {SEASON_ORDER.map((sId) => (
              <option key={sId} value={sId} className="bg-slate-900 text-slate-100">
                {SEASON_CONFIGS[sId].label}
              </option>
            ))}
          </select>
        </div>

        <div className="hidden lg:flex items-center gap-1.5 pr-2 border-r border-white/10 text-[11px] font-mono">
          <Thermometer className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="text-slate-300">Dış: {hvac.outdoorTemp.toFixed(1)}°C</span>
          <span className="text-slate-500">•</span>
          <span className="text-emerald-300">Ev: {avgIndoor.toFixed(1)}°C</span>
        </div>

        <div className="flex items-center gap-1.5 text-sky-400 font-mono text-sm font-semibold min-w-[60px]">
          <Clock className="w-3.5 h-3.5" />
          <span>{formatHour(hour)}</span>
        </div>

        {/* Time Speed Selector: Duraklat (0x) / 1x / 2x / 5x / 10x */}
        <div className="flex items-center gap-0.5 bg-slate-900/75 border border-white/10 rounded-lg p-0.5">
          <button
            onClick={() => setIsPlaying(false)}
            title="Zamanı Duraklat (0x)"
            className={`px-2 py-1 rounded-md text-[11px] font-mono flex items-center gap-1 transition ${
              !isPlaying
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Pause className="w-3 h-3" />
            <span>0x</span>
          </button>
          {[1, 2, 5, 10].map((mult) => {
            const active = isPlaying && Math.abs(timeSpeed / BASE_TIME_SPEED - mult) < 0.1;
            return (
              <button
                key={mult}
                onClick={() => {
                  setTimeSpeed(mult * BASE_TIME_SPEED);
                  setIsPlaying(true);
                }}
                title={`Simülasyon Hızı: ${mult}x`}
                className={`px-2 py-1 rounded-md text-[11px] font-mono transition ${
                  active
                    ? 'bg-sky-500 text-slate-950 font-semibold shadow-sm shadow-sky-500/30'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {mult}x
              </button>
            );
          })}
        </div>

        <input
          type="range"
          min={0}
          max={23.98}
          step={0.05}
          value={hour}
          onChange={(e) => setManualHour(parseFloat(e.target.value))}
          className="villa-slider w-24 sm:w-32"
          aria-label="Saat Kaydırıcısı"
        />
      </div>

      {/* Right: Connection Status & Logout */}
      <div className="glass-panel pointer-events-auto rounded-xl p-1 flex items-center gap-1.5">
        <div
          className={`px-2 py-1 rounded-lg text-[11px] flex items-center gap-1 ${
            firebaseConnected
              ? 'text-emerald-300 bg-emerald-500/10'
              : 'text-amber-300 bg-amber-500/10'
          }`}
          title={firebaseConnected ? 'Firebase RTDB Bağlı' : 'Yerel Senkronizasyon'}
        >
          {firebaseConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          <span className="hidden md:inline">
            {firebaseConnected ? 'Senkron' : 'Yerel'}
          </span>
        </div>

        <button
          onClick={logout}
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-300 hover:bg-rose-500/20 hover:text-rose-200 flex items-center gap-1.5 transition"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Çıkış Yap</span>
        </button>
      </div>
    </header>
  );
};
