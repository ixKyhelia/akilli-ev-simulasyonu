import React, { useState } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  Lightbulb,
  Tv,
  Wind,
  Flame,
  Blinds,
  Thermometer,
  Droplets,
  Waves,
  ShieldAlert,
  Camera,
  Zap,
  DoorOpen,
  Sparkles,
  PowerOff,
  Minus,
  Plus,
  BarChart3,
  Clock,
  SunSnow,
  Sun,
  Lock,
} from 'lucide-react';
import { getAverageIndoorTemp, useVillaStore, SidebarTab } from '../store/useVillaStore';
import {
  DEVICE_WATTS,
  ROOM_CONFIGS,
  ROOM_ORDER,
  SECURITY_CAMERAS,
  MONTHLY_CONSUMPTION_PROFILE,
  WEEKLY_CONSUMPTION_PROFILE,
  SEASON_CONFIGS,
  SEASON_ORDER,
  getActiveTariff,
  CameraId,
  RoomId,
} from '../config/villaConfig';
import { DAY_NAMES, getRoutinePhaseLabel } from '../config/routineSchedule';

interface ToggleRowProps {
  label: string;
  watts?: number;
  active: boolean;
  onToggle: () => void;
  icon?: React.ReactNode;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, watts, active, onToggle, icon }) => (
  <button
    onClick={onToggle}
    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg border text-xs transition ${
      active
        ? 'bg-sky-500/15 border-sky-400/35 text-white'
        : 'bg-slate-900/45 border-white/5 text-slate-400 hover:bg-white/5 hover:text-slate-200'
    }`}
  >
    <div className="flex items-center gap-2">
      <span className={active ? 'text-sky-400' : 'text-slate-500'}>
        {icon ?? <Lightbulb className="w-3.5 h-3.5" />}
      </span>
      <span>{label}</span>
    </div>
    <div className="flex items-center gap-2">
      {watts !== undefined && (
        <span className="text-[10px] font-mono text-slate-400">{watts}W</span>
      )}
      <span
        className={`w-8 h-4 rounded-full p-0.5 transition flex items-center ${
          active ? 'bg-sky-500 justify-end' : 'bg-slate-700 justify-start'
        }`}
      >
        <span className="w-3 h-3 rounded-full bg-white shadow" />
      </span>
    </div>
  </button>
);

export const ControlSidebar: React.FC = () => {
  const sidebarOpen = useVillaStore((s) => s.sidebarOpen);
  const setSidebarOpen = useVillaStore((s) => s.setSidebarOpen);
  const activeTab = useVillaStore((s) => s.activeTab);
  const setActiveTab = useVillaStore((s) => s.setActiveTab);

  const focusedRoomId = useVillaStore((s) => s.focusedRoomId);
  const focusRoom = useVillaStore((s) => s.focusRoom);
  const activeCctv = useVillaStore((s) => s.activeCctv);
  const setActiveCctv = useVillaStore((s) => s.setActiveCctv);
  const mobileCameraRequest = useVillaStore((s) => s.mobileCameraRequest);
  const gateMotorActive = useVillaStore((s) => s.gateMotorActive);

  const [chartMode, setChartMode] = useState<'weekly' | 'yearly'>('weekly');
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  const villaState = useVillaStore((s) => s.villaState);
  const energyHistory = useVillaStore((s) => s.energyHistory);
  const toggleRoomDevice = useVillaStore((s) => s.toggleRoomDevice);
  const setRoomTemp = useVillaStore((s) => s.setRoomTemp);
  const setSeason = useVillaStore((s) => s.setSeason);
  const setHeatingTargetTemp = useVillaStore((s) => s.setHeatingTargetTemp);
  const toggleFrontDoor = useVillaStore((s) => s.toggleFrontDoor);
  const closeAllDoors = useVillaStore((s) => s.closeAllDoors);
  const toggleGate = useVillaStore((s) => s.toggleGate);
  const togglePoolLight = useVillaStore((s) => s.togglePoolLight);
  const togglePoolCirculation = useVillaStore((s) => s.togglePoolCirculation);
  const setPoolAction = useVillaStore((s) => s.setPoolAction);
  const toggleGardenLights = useVillaStore((s) => s.toggleGardenLights);
  const toggleGardenSprinklers = useVillaStore((s) => s.toggleGardenSprinklers);
  const setAutoMode = useVillaStore((s) => s.setAutoMode);
  const jumpToHour = useVillaStore((s) => s.jumpToHour);
  const triggerAwayMode = useVillaStore((s) => s.triggerAwayMode);

  const avgIndoorTemp = getAverageIndoorTemp(villaState.hvac.roomTemps);

  const getTempBadgeClass = (t: number) => {
    if (t < 19) return 'bg-sky-500/20 text-sky-300 border-sky-400/30';
    if (t > 25) return 'bg-amber-500/20 text-amber-300 border-amber-400/30';
    return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30';
  };

  const tabs: Array<{ id: SidebarTab; label: string }> = [
    { id: 'rooms', label: 'Odalar' },
    { id: 'garden', label: 'Bahçe & Havuz' },
    { id: 'cameras', label: 'Kameralar' },
    { id: 'energy', label: 'Enerji & Otomasyon' },
  ];

  const renderRoomDevices = (roomId: RoomId) => {
    const r = villaState.rooms;
    switch (roomId) {
      case 'salon':
        return (
          <div className="space-y-1.5 mt-2">
            <ToggleRow
              label="LED Aydınlatma"
              watts={DEVICE_WATTS.salon.light}
              active={r.salon.light}
              onToggle={() => toggleRoomDevice('salon', 'light')}
            />
            <ToggleRow
              label="Akıllı TV"
              watts={DEVICE_WATTS.salon.tv}
              active={r.salon.tv}
              onToggle={() => toggleRoomDevice('salon', 'tv')}
              icon={<Tv className="w-3.5 h-3.5" />}
            />
            <ToggleRow
              label={`Klima / İklimlendirme${
                r.salon.climate && villaState.hvac.acSalonModulation <= 0.3 ? ' (Eko)' : ''
              }`}
              watts={
                r.salon.climate
                  ? Math.round(DEVICE_WATTS.salon.climate * villaState.hvac.acSalonModulation)
                  : DEVICE_WATTS.salon.climate
              }
              active={r.salon.climate}
              onToggle={() => toggleRoomDevice('salon', 'climate')}
              icon={<Wind className="w-3.5 h-3.5" />}
            />
            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900/45 border border-white/5 text-xs">
              <span className="flex items-center gap-1.5 text-slate-300">
                <Thermometer className="w-3.5 h-3.5 text-amber-400" />
                Hedef Sıcaklık
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setRoomTemp('salon', r.salon.temp - 1)}
                  className="w-5 h-5 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="font-mono w-9 text-center text-sky-300">{r.salon.temp}°C</span>
                <button
                  onClick={() => setRoomTemp('salon', r.salon.temp + 1)}
                  className="w-5 h-5 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
            <ToggleRow
              label="Şömine"
              watts={DEVICE_WATTS.salon.fireplace}
              active={r.salon.fireplace}
              onToggle={() => toggleRoomDevice('salon', 'fireplace')}
              icon={<Flame className="w-3.5 h-3.5" />}
            />
            <ToggleRow
              label={r.salon.curtains ? 'Akıllı Perde (Açık)' : 'Akıllı Perde (Kapalı)'}
              active={r.salon.curtains}
              onToggle={() => toggleRoomDevice('salon', 'curtains')}
              icon={<Blinds className="w-3.5 h-3.5" />}
            />
          </div>
        );

      case 'kitchen':
        return (
          <div className="space-y-1.5 mt-2">
            <ToggleRow
              label="Aydınlatma"
              watts={DEVICE_WATTS.kitchen.light}
              active={r.kitchen.light}
              onToggle={() => toggleRoomDevice('kitchen', 'light')}
            />
            <ToggleRow
              label="Buzdolabı"
              watts={DEVICE_WATTS.kitchen.fridge}
              active={r.kitchen.fridge}
              onToggle={() => toggleRoomDevice('kitchen', 'fridge')}
              icon={<Zap className="w-3.5 h-3.5" />}
            />
            <ToggleRow
              label="Fırın"
              watts={DEVICE_WATTS.kitchen.oven}
              active={r.kitchen.oven}
              onToggle={() => toggleRoomDevice('kitchen', 'oven')}
              icon={<Flame className="w-3.5 h-3.5" />}
            />
            <ToggleRow
              label="Bulaşık Makinesi"
              watts={DEVICE_WATTS.kitchen.dishwasher}
              active={r.kitchen.dishwasher}
              onToggle={() => toggleRoomDevice('kitchen', 'dishwasher')}
              icon={<Droplets className="w-3.5 h-3.5" />}
            />
            <ToggleRow
              label="Davlumbaz"
              watts={DEVICE_WATTS.kitchen.hood}
              active={r.kitchen.hood}
              onToggle={() => toggleRoomDevice('kitchen', 'hood')}
              icon={<Wind className="w-3.5 h-3.5" />}
            />
          </div>
        );

      case 'guest':
        return (
          <div className="space-y-1.5 mt-2">
            <ToggleRow
              label="Aydınlatma"
              watts={DEVICE_WATTS.guest.light}
              active={r.guest.light}
              onToggle={() => toggleRoomDevice('guest', 'light')}
            />
            <ToggleRow
              label="Isıtma"
              watts={DEVICE_WATTS.guest.heating}
              active={r.guest.heating}
              onToggle={() => toggleRoomDevice('guest', 'heating')}
              icon={<Thermometer className="w-3.5 h-3.5" />}
            />
          </div>
        );

      case 'utility':
        return (
          <div className="space-y-1.5 mt-2">
            <ToggleRow
              label="Çamaşır Makinesi"
              watts={DEVICE_WATTS.utility.washer}
              active={r.utility.washer}
              onToggle={() => toggleRoomDevice('utility', 'washer')}
              icon={<Waves className="w-3.5 h-3.5" />}
            />
            <ToggleRow
              label="Kurutma Makinesi"
              watts={DEVICE_WATTS.utility.dryer}
              active={r.utility.dryer}
              onToggle={() => toggleRoomDevice('utility', 'dryer')}
              icon={<Wind className="w-3.5 h-3.5" />}
            />
            <ToggleRow
              label={`Kombi${
                r.utility.boiler && villaState.hvac.boilerModulation <= 0.3 ? ' (Eko)' : ''
              }`}
              watts={
                r.utility.boiler
                  ? Math.round(DEVICE_WATTS.utility.boiler * villaState.hvac.boilerModulation)
                  : DEVICE_WATTS.utility.boiler
              }
              active={r.utility.boiler}
              onToggle={() => toggleRoomDevice('utility', 'boiler')}
              icon={<Flame className="w-3.5 h-3.5" />}
            />
          </div>
        );

      case 'groundBath':
        return (
          <div className="space-y-1.5 mt-2">
            <ToggleRow
              label="Banyo Aydınlatması"
              watts={DEVICE_WATTS.groundBath.light}
              active={r.groundBath.light}
              onToggle={() => toggleRoomDevice('groundBath', 'light')}
            />
          </div>
        );

      case 'hall':
        return (
          <div className="space-y-1.5 mt-2">
            <ToggleRow
              label="Hol & Merdiven Aydınlatması"
              watts={DEVICE_WATTS.hall.light}
              active={r.hall.light}
              onToggle={() => toggleRoomDevice('hall', 'light')}
            />
          </div>
        );

      case 'master':
        return (
          <div className="space-y-1.5 mt-2">
            <ToggleRow
              label="Oda Aydınlatması"
              watts={DEVICE_WATTS.master.light}
              active={r.master.light}
              onToggle={() => toggleRoomDevice('master', 'light')}
            />
            <ToggleRow
              label="Başucu Lambası"
              watts={DEVICE_WATTS.master.bedsideLamp}
              active={r.master.bedsideLamp}
              onToggle={() => toggleRoomDevice('master', 'bedsideLamp')}
            />
            <ToggleRow
              label="Ebeveyn Banyosu Işığı"
              watts={DEVICE_WATTS.master.bathLight}
              active={r.master.bathLight}
              onToggle={() => toggleRoomDevice('master', 'bathLight')}
            />
            <ToggleRow
              label={`Klima / Isıtma${
                r.master.climate && villaState.hvac.acMasterModulation <= 0.3 ? ' (Eko)' : ''
              }`}
              watts={
                r.master.climate
                  ? Math.round(DEVICE_WATTS.master.climate * villaState.hvac.acMasterModulation)
                  : DEVICE_WATTS.master.climate
              }
              active={r.master.climate}
              onToggle={() => toggleRoomDevice('master', 'climate')}
              icon={<Wind className="w-3.5 h-3.5" />}
            />
            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900/45 border border-white/5 text-xs">
              <span className="flex items-center gap-1.5 text-slate-300">
                <Thermometer className="w-3.5 h-3.5 text-amber-400" />
                Hedef Sıcaklık
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setRoomTemp('master', r.master.temp - 1)}
                  className="w-5 h-5 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="font-mono w-9 text-center text-sky-300">{r.master.temp}°C</span>
                <button
                  onClick={() => setRoomTemp('master', r.master.temp + 1)}
                  className="w-5 h-5 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        );

      case 'kids':
        return (
          <div className="space-y-1.5 mt-2">
            <ToggleRow
              label="Aydınlatma"
              watts={DEVICE_WATTS.kids.light}
              active={r.kids.light}
              onToggle={() => toggleRoomDevice('kids', 'light')}
            />
            <ToggleRow
              label="Isıtma"
              watts={DEVICE_WATTS.kids.heating}
              active={r.kids.heating}
              onToggle={() => toggleRoomDevice('kids', 'heating')}
              icon={<Thermometer className="w-3.5 h-3.5" />}
            />
          </div>
        );

      case 'office':
        return (
          <div className="space-y-1.5 mt-2">
            <ToggleRow
              label="Aydınlatma"
              watts={DEVICE_WATTS.office.light}
              active={r.office.light}
              onToggle={() => toggleRoomDevice('office', 'light')}
            />
            <ToggleRow
              label="Bilgisayar / Ofis"
              watts={DEVICE_WATTS.office.pc}
              active={r.office.pc}
              onToggle={() => toggleRoomDevice('office', 'pc')}
              icon={<Zap className="w-3.5 h-3.5" />}
            />
          </div>
        );

      case 'terrace':
        return (
          <div className="space-y-1.5 mt-2">
            <ToggleRow
              label="Teras Aydınlatması"
              watts={DEVICE_WATTS.terrace.light}
              active={r.terrace.light}
              onToggle={() => toggleRoomDevice('terrace', 'light')}
            />
          </div>
        );
    }
  };

  return (
    <aside
      className={`fixed top-16 right-3 bottom-3 z-20 flex items-start transition-transform duration-300 ${
        sidebarOpen ? 'translate-x-0' : 'translate-x-[calc(100%-36px)]'
      }`}
    >
      {/* Collapse / Expand Handle */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        title={sidebarOpen ? 'Paneli Gizle' : 'Paneli Aç'}
        className="glass-panel mt-3 mr-1.5 w-8 h-10 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 transition"
      >
        {sidebarOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>

      {/* Main Sidebar Panel */}
      <div className="glass-panel w-[330px] sm:w-[355px] h-full rounded-2xl flex flex-col overflow-hidden">
        {/* Tabs */}
        <div className="grid grid-cols-4 gap-1 p-1.5 border-b border-white/10 bg-slate-900/50">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`py-2 px-1 rounded-lg text-[11px] font-medium leading-tight text-center transition ${
                activeTab === t.id
                  ? 'bg-sky-500 text-slate-950 font-semibold shadow-sm'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {/* TAB 1: ODALAR */}
          {activeTab === 'rooms' && (
            <>
              {/* 4 Mevsim & İklimlendirme (HVAC) Kartı */}
              <div className="glass-card rounded-xl p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <SunSnow className="w-4 h-4 text-amber-300" />
                    4 Mevsim & İklimlendirme
                  </h3>
                  <div className="text-[10px] font-mono text-slate-300">
                    Dış: <span className="text-sky-300">{villaState.hvac.outdoorTemp.toFixed(1)}°C</span> • Ev:{' '}
                    <span className="text-emerald-300">{avgIndoorTemp.toFixed(1)}°C</span>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1">
                  {SEASON_ORDER.map((sId) => {
                    const active = villaState.time.season === sId;
                    return (
                      <button
                        key={sId}
                        onClick={() => setSeason(sId)}
                        className={`py-1.5 px-1 rounded-lg text-[10px] font-medium transition border ${
                          active
                            ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                            : 'bg-slate-900/55 border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {SEASON_CONFIGS[sId].short}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900/55 border border-white/5 text-xs">
                  <div>
                    <div className="text-[11px] text-slate-200 flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-orange-400" />
                      <span>Kombi / Doğalgaz Hedefi</span>
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                      {!villaState.rooms.utility.boiler
                        ? 'Kapalı • 0.00 m³/sa'
                        : villaState.hvac.boilerModulation <= 0.3
                          ? `Eko Tasarruf • ${villaState.hvac.gasFlowM3h.toFixed(2)} m³/sa`
                          : `Tam Güç • ${villaState.hvac.gasFlowM3h.toFixed(2)} m³/sa`}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setHeatingTargetTemp(villaState.hvac.heatingTargetTemp - 1)}
                      className="w-5 h-5 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="font-mono w-9 text-center text-amber-300">
                      {villaState.hvac.heatingTargetTemp}°C
                    </span>
                    <button
                      onClick={() => setHeatingTargetTemp(villaState.hvac.heatingTargetTemp + 1)}
                      className="w-5 h-5 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Kapı Kontrolü Kartı */}
              <div className="glass-card rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <DoorOpen className="w-4 h-4 text-sky-400" />
                    Kapı Otomasyonu
                  </h3>
                  <button
                    onClick={closeAllDoors}
                    className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-500/25 border border-white/10 hover:border-rose-400/40 text-[10px] font-semibold text-slate-200 flex items-center gap-1 transition"
                  >
                    <Lock className="w-3 h-3 text-rose-300" />
                    Tüm Kapıları Kapat
                  </button>
                </div>
                <ToggleRow
                  label={
                    villaState.doors.frontDoor
                      ? 'Ana Giriş Kapısı (Açık)'
                      : 'Ana Giriş Kapısı (Kapalı)'
                  }
                  active={villaState.doors.frontDoor}
                  onToggle={toggleFrontDoor}
                  icon={<DoorOpen className="w-3.5 h-3.5" />}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                <span>Odaya tıklayarak güvenli kamera odağına geçin</span>
                {focusedRoomId && (
                  <button
                    onClick={() => focusRoom(null)}
                    className="text-sky-400 hover:underline font-medium"
                  >
                    Tüm Ev
                  </button>
                )}
              </div>

              {ROOM_ORDER.map((roomId) => {
                const cfg = ROOM_CONFIGS[roomId];
                const isFocused = focusedRoomId === roomId;
                const roomTemp = villaState.hvac.roomTemps[roomId] ?? 22;
                return (
                  <div
                    key={roomId}
                    className={`glass-card rounded-xl p-3 transition ${
                      isFocused ? 'border-sky-400/50 bg-sky-950/25' : ''
                    }`}
                  >
                    <button
                      onClick={() => focusRoom(roomId)}
                      className="w-full flex items-center justify-between text-left group"
                    >
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold text-white group-hover:text-sky-300 transition">
                            {cfg.name}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
                            {cfg.floor === 'ground' ? 'Zemin' : 'Üst Kat'}
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded border font-mono flex items-center gap-0.5 ${getTempBadgeClass(
                              roomTemp
                            )}`}
                            title="DHT22 Canlı Sıcaklık Sensörü"
                          >
                            <Thermometer className="w-2.5 h-2.5" />
                            {roomTemp.toFixed(1)}°C
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{cfg.subtitle}</p>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-1 rounded-md font-medium shrink-0 ${
                          isFocused
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-white/5 text-slate-300 group-hover:bg-white/15'
                        }`}
                      >
                        {isFocused ? 'Odaklı' : 'Odaklan'}
                      </span>
                    </button>

                    {renderRoomDevices(roomId)}
                  </div>
                );
              })}
            </>
          )}

          {/* TAB 2: BAHÇE & HAVUZ */}
          {activeTab === 'garden' && (
            <>
              <div className="glass-card rounded-xl p-3 space-y-2">
                <h3 className="text-xs font-semibold text-white flex items-center gap-2">
                  <DoorOpen className="w-4 h-4 text-sky-400" />
                  Bahçe Kapıları
                </h3>
                <ToggleRow
                  label={
                    villaState.gates.slidingGate
                      ? 'Sürgülü Araç Kapısı (Açık)'
                      : 'Sürgülü Araç Kapısı (Kapalı)'
                  }
                  active={villaState.gates.slidingGate}
                  onToggle={() => toggleGate('slidingGate')}
                  icon={<DoorOpen className="w-3.5 h-3.5" />}
                />
                <ToggleRow
                  label={
                    villaState.gates.pedestrianGate
                      ? 'Yaya Kapısı (Açık)'
                      : 'Yaya Kapısı (Kapalı)'
                  }
                  active={villaState.gates.pedestrianGate}
                  onToggle={() => toggleGate('pedestrianGate')}
                  icon={<DoorOpen className="w-3.5 h-3.5" />}
                />
              </div>

              <div className="glass-card rounded-xl p-3 space-y-2.5">
                <h3 className="text-xs font-semibold text-white flex items-center gap-2">
                  <Waves className="w-4 h-4 text-cyan-400" />
                  Yüzme Havuzu Kontrolü
                </h3>
                <ToggleRow
                  label="Su Altı LED Aydınlatma"
                  watts={DEVICE_WATTS.pool.light}
                  active={villaState.pool.light}
                  onToggle={togglePoolLight}
                />
                <ToggleRow
                  label="Devir Daim Motoru"
                  watts={DEVICE_WATTS.pool.circulation}
                  active={villaState.pool.circulation}
                  onToggle={togglePoolCirculation}
                  icon={<Waves className="w-3.5 h-3.5" />}
                />

                <div className="pt-1">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-300">Su Seviyesi</span>
                    <span className="font-mono text-cyan-300">
                      %{Math.round(villaState.pool.waterLevel)}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all"
                      style={{ width: `${Math.round(villaState.pool.waterLevel)}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 mt-2">
                    <button
                      onClick={() => setPoolAction('fill')}
                      className={`py-1.5 rounded-lg text-[11px] font-medium transition ${
                        villaState.pool.action === 'fill'
                          ? 'bg-cyan-500 text-slate-950'
                          : 'bg-white/10 text-slate-200 hover:bg-white/15'
                      }`}
                    >
                      Doldur
                    </button>
                    <button
                      onClick={() => setPoolAction('idle')}
                      className={`py-1.5 rounded-lg text-[11px] font-medium transition ${
                        villaState.pool.action === 'idle'
                          ? 'bg-slate-600 text-white'
                          : 'bg-white/10 text-slate-200 hover:bg-white/15'
                      }`}
                    >
                      Durdur
                    </button>
                    <button
                      onClick={() => setPoolAction('drain')}
                      className={`py-1.5 rounded-lg text-[11px] font-medium transition ${
                        villaState.pool.action === 'drain'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white/10 text-slate-200 hover:bg-white/15'
                      }`}
                    >
                      Boşalt
                    </button>
                  </div>
                </div>
              </div>

              <div className="glass-card rounded-xl p-3 space-y-2.5">
                <h3 className="text-xs font-semibold text-white flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-emerald-400" />
                  Bahçe Aydınlatma & Sulama
                </h3>
                <ToggleRow
                  label="Bahçe Duvar & Yol Lambaları"
                  watts={DEVICE_WATTS.garden.lights}
                  active={villaState.garden.lights}
                  onToggle={toggleGardenLights}
                />
                <ToggleRow
                  label="Fıskiye Sulama Sistemi"
                  watts={DEVICE_WATTS.garden.sprinklers}
                  active={villaState.garden.sprinklers}
                  onToggle={toggleGardenSprinklers}
                  icon={<Droplets className="w-3.5 h-3.5" />}
                />
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-300">Canlı Çim Nemi</span>
                    <span
                      className={`font-mono font-semibold ${
                        villaState.garden.moisture < 30 ? 'text-amber-400' : 'text-emerald-400'
                      }`}
                    >
                      %{Math.round(villaState.garden.moisture)}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        villaState.garden.moisture < 30 ? 'bg-amber-400' : 'bg-emerald-400'
                      }`}
                      style={{ width: `${Math.round(villaState.garden.moisture)}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Otomatik Modda nem %30 altına düştüğünde fıskiyeler devreye girer.
                  </p>
                </div>
              </div>
            </>
          )}

          {/* TAB 3: KAMERALAR */}
          {activeTab === 'cameras' && (
            <>
              <div className="glass-card rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-white flex items-center gap-2">
                    <Camera className="w-4 h-4 text-rose-400" />
                    Güvenlik Kameraları (CCTV)
                  </h3>
                  {activeCctv !== 'none' && (
                    <button
                      onClick={() => setActiveCctv('none')}
                      className="text-[11px] text-rose-300 hover:underline"
                    >
                      Kapat
                    </button>
                  )}
                </div>

                {(Object.keys(SECURITY_CAMERAS) as CameraId[]).map((id) => {
                  const cam = SECURITY_CAMERAS[id];
                  const active = activeCctv === id;
                  return (
                    <button
                      key={id}
                      onClick={() => setActiveCctv(active ? 'none' : id)}
                      className={`w-full text-left p-2.5 rounded-xl border transition ${
                        active
                          ? 'bg-rose-500/15 border-rose-400/40 text-white'
                          : 'bg-slate-900/50 border-white/5 text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">{cam.label}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                            active
                              ? 'bg-red-500 text-white'
                              : 'bg-white/10 text-slate-400'
                          }`}
                        >
                          {active ? 'CANLI' : 'İZLE'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">{cam.description}</p>
                    </button>
                  );
                })}
              </div>

              <div className="glass-card rounded-xl p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Mobil APK Yayın Talebi</span>
                  <span
                    className={`font-mono px-2 py-0.5 rounded text-[11px] ${
                      mobileCameraRequest !== 'none'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {mobileCameraRequest === 'none'
                      ? 'Beklemede'
                      : `${mobileCameraRequest.toUpperCase()} Aktif`}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Mobil uygulama kamera talep ettiğinde seçili açıdan saniyede 1 kare (320×180 JPEG) Firebase üzerinden otomatik yayınlanır.
                </p>
              </div>
            </>
          )}

          {/* TAB 4: ENERJİ & OTOMASYON */}
          {activeTab === 'energy' && (() => {
            const activeTariff = getActiveTariff(villaState.time.hour);
            const standbyWatts = DEVICE_WATTS.standby + DEVICE_WATTS.kitchen.fridge;
            const maxMonthKwh = Math.max(...energyHistory.monthlyKwh, 1);
            const maxWeekKwh = Math.max(...energyHistory.weeklyKwh, 1);
            const selectedMonthIdx =
              chartMode === 'yearly'
                ? hoveredBarIdx ?? energyHistory.activeMonthIndex
                : energyHistory.activeMonthIndex;
            const selectedMonthMeta = MONTHLY_CONSUMPTION_PROFILE[selectedMonthIdx];
            const selectedMonthKwh = energyHistory.monthlyKwh[selectedMonthIdx] ?? 0;
            const selectedMonthCostTl = energyHistory.monthlyCostTl[selectedMonthIdx] ?? 0;
            const activeDayIdx = hoveredBarIdx ?? villaState.time.dayOfWeek;
            const selectedWeekDay =
              chartMode === 'weekly'
                ? WEEKLY_CONSUMPTION_PROFILE[activeDayIdx] ?? WEEKLY_CONSUMPTION_PROFILE[0]
                : null;
            const selectedWeekKwh = energyHistory.weeklyKwh[activeDayIdx] ?? 0;
            const selectedWeekCostTl = energyHistory.weeklyCostTl[activeDayIdx] ?? 0;
            const isGridSurplus = villaState.stats.netWatts <= 0;
            const seasonBarColor = (season: 'winter' | 'spring' | 'summer' | 'autumn') => {
              switch (season) {
                case 'winter':
                  return 'bg-sky-400/85 hover:bg-sky-300';
                case 'summer':
                  return 'bg-amber-400/85 hover:bg-amber-300';
                case 'spring':
                  return 'bg-emerald-400/80 hover:bg-emerald-300';
                case 'autumn':
                  return 'bg-indigo-400/80 hover:bg-indigo-300';
              }
            };

            return (
              <>
                {/* Live Power, Gas, 3-Time Tariff & Cost Stats */}
                <div className="glass-card rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-white flex items-center gap-2">
                      <Zap className="w-4 h-4 text-amber-400" />
                      Anlık Enerji & Gider Hesabı
                    </h3>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                        activeTariff.code === 'T2'
                          ? 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                          : activeTariff.code === 'T1'
                            ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                            : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                      }`}
                    >
                      {activeTariff.code} • {activeTariff.rateTlPerKwh.toFixed(2)} TL/kWh
                    </span>
                  </div>

                  {/* Active Tariff Info */}
                  <div className="rounded-lg bg-slate-900/70 border border-white/5 px-2.5 py-1.5 flex items-center justify-between text-[11px]">
                    <span className="text-slate-300 flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-sky-400" />
                      {activeTariff.name}
                    </span>
                    <span className="font-mono text-slate-400">{activeTariff.windowLabel}</span>
                  </div>

                  {/* Solar GES & Net Grid Live 3-Box Strip */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <div className="rounded-lg bg-slate-900/75 p-2 border border-white/5">
                      <div className="text-[9px] text-slate-400">Anlık Tüketim</div>
                      <div className="text-xs font-bold font-mono text-amber-300 mt-0.5">
                        {villaState.stats.currentWatts.toLocaleString('tr-TR')} W
                      </div>
                    </div>
                    <div className="rounded-lg bg-emerald-950/35 p-2 border border-emerald-500/20">
                      <div className="text-[9px] text-emerald-300/90 flex items-center gap-1">
                        <Sun className="w-2.5 h-2.5 text-amber-300" />
                        <span>Güneş (GES)</span>
                      </div>
                      <div className="text-xs font-bold font-mono text-emerald-300 mt-0.5">
                        -{villaState.stats.solarWatts.toLocaleString('tr-TR')} W
                      </div>
                    </div>
                    <div
                      className={`rounded-lg p-2 border ${
                        isGridSurplus
                          ? 'bg-emerald-500/15 border-emerald-400/40'
                          : 'bg-slate-900/75 border-white/5'
                      }`}
                    >
                      <div className="text-[9px] text-slate-400">
                        {isGridSurplus ? 'Şebekeye Satış' : 'Net Şebeke'}
                      </div>
                      <div
                        className={`text-xs font-bold font-mono mt-0.5 ${
                          isGridSurplus ? 'text-emerald-300' : 'text-sky-300'
                        }`}
                      >
                        {isGridSurplus
                          ? `+${Math.abs(villaState.stats.netWatts).toLocaleString('tr-TR')} W`
                          : `${villaState.stats.netWatts.toLocaleString('tr-TR')} W`}
                      </div>
                      <div
                        className={`text-[8px] font-medium ${
                          isGridSurplus ? 'text-emerald-300/90' : 'text-slate-400'
                        }`}
                      >
                        {isGridSurplus ? 'Tasarruf / Satış' : 'Çekilen'}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-slate-900/60 p-2.5 border border-white/5">
                      <div className="text-[10px] text-slate-400">Saatlik Net / Günlük</div>
                      <div
                        className={`text-sm font-bold font-mono ${
                          isGridSurplus ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {isGridSurplus
                          ? `+${Math.abs(villaState.stats.netHourlyCostTl).toFixed(2)} TL/sa`
                          : `${villaState.stats.netHourlyCostTl.toFixed(2)} TL/sa`}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        ~{villaState.stats.dailyKwh.toFixed(1)} kWh • {villaState.stats.activeDevicesCount} aktif
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-900/60 p-2.5 border border-white/5">
                      <div className="text-[10px] text-slate-400">Tahmini Aylık / Yıllık</div>
                      <div className="text-sm font-bold font-mono text-sky-300">
                        {villaState.stats.monthlyCostTl.toLocaleString('tr-TR')} TL
                      </div>
                      <div className="text-[10px] font-mono text-indigo-300">
                        Yıl: {villaState.stats.yearlyCostTl.toLocaleString('tr-TR')} TL
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg bg-slate-900/65 border border-white/10 px-2.5 py-2 flex items-center justify-between text-[11px]">
                    <span className="text-slate-200 flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-orange-400" />
                      Doğalgaz (Kombi)
                    </span>
                    <span className="font-mono text-orange-300">
                      {villaState.stats.gasFlowM3h.toFixed(2)} m³/sa •{' '}
                      {villaState.stats.gasHourlyCostTl.toFixed(2)} TL/sa
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="px-2 py-0.5 rounded bg-slate-900/80 border border-white/10 text-slate-300 font-mono">
                      Baz Yük: {standbyWatts}W (Buzdolabı + Sistem)
                    </span>
                    {gateMotorActive && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 font-mono animate-pulse">
                        Kapı Motoru Aktif (+{DEVICE_WATTS.gateMotor}W)
                      </span>
                    )}
                  </div>
                </div>

                {/* 7-Day Weekly / 12-Month Yearly Consumption Chart with Segmented Toggle */}
                <div className="glass-card rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <BarChart3 className="w-4 h-4 text-sky-400" />
                      Tüketim Grafiği
                    </h3>
                    <div className="inline-flex rounded-lg bg-slate-900/90 border border-white/10 p-0.5 text-[10px] font-medium">
                      <button
                        onClick={() => {
                          setChartMode('weekly');
                          setHoveredBarIdx(null);
                        }}
                        className={`px-2 py-0.5 rounded-md transition ${
                          chartMode === 'weekly'
                            ? 'bg-sky-500 text-slate-950 font-semibold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        7 Günlük
                      </button>
                      <button
                        onClick={() => {
                          setChartMode('yearly');
                          setHoveredBarIdx(null);
                        }}
                        className={`px-2 py-0.5 rounded-md transition ${
                          chartMode === 'yearly'
                            ? 'bg-sky-500 text-slate-950 font-semibold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Yıllık
                      </button>
                    </div>
                  </div>

                  <div className="rounded-lg bg-slate-900/75 border border-white/5 px-2.5 py-2 flex items-center justify-between gap-2 text-[11px] min-h-[38px]">
                    {chartMode === 'weekly' && selectedWeekDay ? (
                      <>
                        <div className="min-w-0">
                          <span className="font-semibold text-white">{selectedWeekDay.day}</span>
                          {selectedWeekDay.dayIndex === villaState.time.dayOfWeek && (
                            <span className="ml-1.5 text-[9px] px-1 py-0.5 rounded bg-sky-500/25 text-sky-300">
                              Canlı
                            </span>
                          )}
                          <div className="text-[10px] text-slate-400 truncate">
                            {selectedWeekDay.note}
                          </div>
                        </div>
                        <span className="font-mono text-sky-300 shrink-0">
                          {selectedWeekKwh.toFixed(2)} kWh •{' '}
                          <span className="text-amber-300">{selectedWeekCostTl.toFixed(1)} TL</span>
                        </span>
                      </>
                    ) : selectedMonthMeta ? (
                      <>
                        <div>
                          <span className="font-semibold text-white">{selectedMonthMeta.month}</span>
                          {selectedMonthIdx === energyHistory.activeMonthIndex && (
                            <span className="ml-1.5 text-[9px] px-1 py-0.5 rounded bg-emerald-500/25 text-emerald-300">
                              Aktif Ay
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-sky-300">
                          {selectedMonthKwh.toFixed(2)} kWh •{' '}
                          <span className="text-amber-300">
                            {Math.round(selectedMonthCostTl).toLocaleString('tr-TR')} TL
                          </span>
                        </span>
                      </>
                    ) : null}
                  </div>

                  <div
                    className="h-28 flex items-end justify-between gap-1 pt-2 px-1.5 bg-slate-950/50 rounded-lg border border-white/5"
                    onMouseLeave={() => setHoveredBarIdx(null)}
                  >
                    {chartMode === 'weekly'
                      ? WEEKLY_CONSUMPTION_PROFILE.map((item, idx) => {
                          const liveKwh = energyHistory.weeklyKwh[idx] ?? item.kwh;
                          const pct = Math.max(18, Math.round((liveKwh / maxWeekKwh) * 100));
                          const isHovered = hoveredBarIdx === idx;
                          const isCurrentDay = item.dayIndex === villaState.time.dayOfWeek;
                          const isLaundry = idx === 2 || idx === 6;
                          return (
                            <div
                              key={item.short}
                              onMouseEnter={() => setHoveredBarIdx(idx)}
                              className="flex-1 h-full flex flex-col items-center justify-end gap-1 cursor-pointer"
                            >
                              <div className="w-full flex-1 flex items-end justify-center px-0.5">
                                <div
                                  className={`w-full rounded-t transition-all duration-150 ${
                                    isCurrentDay
                                      ? 'bg-sky-400 ring-1 ring-white shadow-[0_0_8px_rgba(56,189,248,0.5)]'
                                      : isLaundry
                                        ? 'bg-amber-400/80 hover:bg-amber-300'
                                        : 'bg-indigo-400/75 hover:bg-indigo-300'
                                  } ${isHovered ? 'brightness-110' : 'opacity-90'}`}
                                  style={{ height: `${pct}%` }}
                                />
                              </div>
                              <span
                                className={`text-[9px] font-mono leading-none pb-1 ${
                                  isCurrentDay
                                    ? 'text-sky-300 font-bold'
                                    : isHovered
                                      ? 'text-white font-bold'
                                      : 'text-slate-400'
                                }`}
                              >
                                {item.short}
                              </span>
                            </div>
                          );
                        })
                      : MONTHLY_CONSUMPTION_PROFILE.map((item, idx) => {
                          const liveKwh = energyHistory.monthlyKwh[idx] ?? item.kwh;
                          const pct = Math.max(18, Math.round((liveKwh / maxMonthKwh) * 100));
                          const isHovered = hoveredBarIdx === idx;
                          const isActiveMonth = idx === energyHistory.activeMonthIndex;
                          return (
                            <div
                              key={item.short}
                              onMouseEnter={() => setHoveredBarIdx(idx)}
                              className="flex-1 h-full flex flex-col items-center justify-end gap-1 cursor-pointer group"
                            >
                              <div className="w-full flex-1 flex items-end justify-center px-[1px]">
                                <div
                                  className={`w-full rounded-t transition-all duration-150 ${seasonBarColor(
                                    item.season
                                  )} ${
                                    isActiveMonth
                                      ? 'ring-1 ring-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.45)]'
                                      : isHovered
                                        ? 'ring-1 ring-white brightness-110'
                                        : 'opacity-90'
                                  }`}
                                  style={{ height: `${pct}%` }}
                                />
                              </div>
                              <span
                                className={`text-[9px] font-mono leading-none pb-1 ${
                                  isActiveMonth
                                    ? 'text-emerald-300 font-bold'
                                    : isHovered
                                      ? 'text-white font-bold'
                                      : 'text-slate-400'
                                }`}
                              >
                                {item.short}
                              </span>
                            </div>
                          );
                        })}
                  </div>
                </div>

                {/* 7-Day Automation & Quick Jump */}
                <div className="glass-card rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-sky-400" />
                      7 Günlük Akıllı Yaşam Otomasyonu
                    </h3>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-200">
                      {DAY_NAMES[villaState.time.dayOfWeek]}
                    </span>
                  </div>

                  <ToggleRow
                    label="Otomatik Mod (7 Günlük Aile Rutini)"
                    active={villaState.time.autoMode}
                    onToggle={() => setAutoMode(!villaState.time.autoMode)}
                    icon={<Sparkles className="w-3.5 h-3.5" />}
                  />

                  <div className="rounded-lg bg-slate-900/65 border border-white/5 px-2.5 py-2 text-[11px] text-sky-300">
                    {getRoutinePhaseLabel(villaState.time.hour, villaState.time.dayOfWeek)}
                  </div>

                  <div>
                    <div className="text-[11px] text-slate-400 mb-1.5">Hızlı Saat & Gün Atlama</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => jumpToHour(8.0)}
                        className="py-1.5 px-2 rounded-lg bg-white/10 hover:bg-sky-500/25 hover:text-sky-200 text-[11px] font-medium text-slate-200 transition"
                      >
                        08:00 Servis
                      </button>
                      <button
                        onClick={() => jumpToHour(8.88, 0)}
                        className="py-1.5 px-2 rounded-lg bg-white/10 hover:bg-sky-500/25 hover:text-sky-200 text-[11px] font-medium text-slate-200 transition"
                      >
                        08:53 Baba Çıkış
                      </button>
                      <button
                        onClick={() => jumpToHour(17.95, 0)}
                        className="py-1.5 px-2 rounded-lg bg-white/10 hover:bg-sky-500/25 hover:text-sky-200 text-[11px] font-medium text-slate-200 transition"
                      >
                        17:57 Baba Dönüş
                      </button>
                      <button
                        onClick={() => jumpToHour(20.0)}
                        className="py-1.5 px-2 rounded-lg bg-white/10 hover:bg-sky-500/25 hover:text-sky-200 text-[11px] font-medium text-slate-200 transition"
                      >
                        20:00 Akşam
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 mt-1.5">
                      <button
                        onClick={() => jumpToHour(19.1, 0)}
                        className="py-1.5 px-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/25 text-[10px] font-medium text-cyan-200 transition"
                      >
                        Pzt Duş
                      </button>
                      <button
                        onClick={() => jumpToHour(14.3, 2)}
                        className="py-1.5 px-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/30 border border-indigo-400/25 text-[10px] font-medium text-indigo-200 transition"
                      >
                        Çar Çamaşır
                      </button>
                      <button
                        onClick={() => jumpToHour(18.92, 5)}
                        className="py-1.5 px-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500/30 border border-purple-400/25 text-[10px] font-medium text-purple-200 transition"
                      >
                        Cmt Misafir Geliş
                      </button>
                      <button
                        onClick={() => jumpToHour(22.66, 5)}
                        className="py-1.5 px-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/25 text-[10px] font-medium text-rose-200 transition"
                      >
                        Cmt Uyku
                      </button>
                      <button
                        onClick={() => jumpToHour(11.5, 6)}
                        className="py-1.5 px-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-400/25 text-[10px] font-medium text-emerald-200 transition"
                      >
                        Pazar Havuz
                      </button>
                      <button
                        onClick={() => jumpToHour(14.82, 6)}
                        className="py-1.5 px-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/25 text-[10px] font-medium text-amber-200 transition"
                      >
                        Paz Misafir Gidiş
                      </button>
                    </div>
                  </div>
                </div>

                {/* One-Click Away Mode */}
                <button
                  onClick={triggerAwayMode}
                  className="w-full py-3 px-4 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 font-semibold text-xs flex items-center justify-center gap-2 transition shadow-lg"
                >
                  <PowerOff className="w-4 h-4" />
                  <span>Evden Çıkış Modu (Tümünü Kapat & Kilitle)</span>
                </button>

                <div className="glass-card rounded-xl p-2.5 flex items-start gap-2 text-[11px] text-slate-400">
                  <ShieldAlert className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <span>
                    Buzdolabı ve kombi dışındaki tüm aydınlatma, klima, TV ve kapılar tek tıkla güvenli konuma alınır.
                  </span>
                </div>
              </>
            );
          })()}
        </div>
      </div>
    </aside>
  );
};
