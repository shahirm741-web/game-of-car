import React, { useState } from 'react';
import { Camera, Flame, Pause, RotateCcw, Shield, Volume2, VolumeX, ChevronDown, ChevronUp } from 'lucide-react';
import { RaceTelemetry } from '../types/game';
import { SpeedometerGauge } from './SpeedometerGauge';

interface RaceHudProps {
  telemetry: RaceTelemetry;
  levelName: string;
  musicMuted: boolean;
  onPause: () => void;
  onRestart: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
}

export function formatRaceTime(seconds: number): string {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.floor((s * 100) % 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
}

export const RaceHud: React.FC<RaceHudProps> = ({
  telemetry,
  levelName,
  musicMuted,
  onPause,
  onRestart,
  onCycleCamera,
  onToggleMute,
}) => {
  const [showKeyGuide, setShowKeyGuide] = useState(true);

  const cameraLabel =
    telemetry.cameraMode === 'chase'
      ? 'Chase'
      : telemetry.cameraMode === 'far'
      ? 'Wide'
      : 'Cockpit';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-5">
      {/* Top Row: Left Telemetry + Minimap | Right Speedometer + Nitro */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Cluster */}
        <div className="flex flex-col gap-3 pointer-events-auto">
          <div className="flex items-center gap-2.5">
            <button
              onClick={onPause}
              title="Pause (ESC)"
              className="w-11 h-11 rounded-lg border border-white/15 flex items-center justify-center text-white hover:border-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(10, 14, 22, 0.8)' }}
            >
              <Pause className="w-5 h-5" />
            </button>

            <div
              className="px-4 py-2 rounded-lg border border-white/15 flex items-center gap-5"
              style={{ backgroundColor: 'rgba(10, 14, 22, 0.8)' }}
            >
              <div>
                <div className="text-[11px] font-medium text-slate-400">POS</div>
                <div className="font-display font-bold text-xl leading-tight text-amber-400 tabular-nums">
                  {telemetry.position}
                  <span className="text-slate-400 text-sm">/{telemetry.totalRacers}</span>
                </div>
              </div>
              <div className="w-px h-7 bg-white/10" />
              <div>
                <div className="text-[11px] font-medium text-slate-400">LAP</div>
                <div className="font-display font-bold text-xl leading-tight text-white tabular-nums">
                  {telemetry.lap}
                  <span className="text-slate-400 text-sm">/{telemetry.totalLaps}</span>
                </div>
              </div>
              <div className="w-px h-7 bg-white/10" />
              <div>
                <div className="text-[11px] font-medium text-slate-400">TIME</div>
                <div className="font-mono-tabular font-bold text-base leading-tight text-white">
                  {formatRaceTime(telemetry.elapsedTime)}
                </div>
              </div>
              <div className="w-px h-7 bg-white/10" />
              <div>
                <div className="text-[11px] font-medium text-slate-400">LIMIT</div>
                <div
                  className={`font-mono-tabular font-bold text-base leading-tight ${
                    telemetry.remainingTime < 20 ? 'text-red-400' : 'text-slate-200'
                  }`}
                >
                  {Math.ceil(telemetry.remainingTime)}s
                </div>
              </div>
            </div>
          </div>

          {/* Minimap + Score Row */}
          <div className="flex items-start gap-3">
            <div
              className="w-32 h-32 rounded-lg border border-white/15 p-2 flex flex-col justify-between"
              style={{ backgroundColor: 'rgba(10, 14, 22, 0.78)' }}
            >
              <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
                {telemetry.minimapPath && (
                  <path
                    d={telemetry.minimapPath}
                    fill="none"
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth="5"
                    strokeLinejoin="round"
                  />
                )}
                {telemetry.minimapDots.map((dot, idx) => (
                  <circle
                    key={idx}
                    cx={dot.x}
                    cy={dot.y}
                    r={dot.isPlayer ? 4.6 : 3.2}
                    fill={dot.color}
                    stroke="#090d16"
                    strokeWidth="1.2"
                  />
                ))}
              </svg>
            </div>

            <div
              className="px-3.5 py-2.5 rounded-lg border border-white/15 flex flex-col gap-1"
              style={{ backgroundColor: 'rgba(10, 14, 22, 0.78)' }}
            >
              <span className="text-[11px] font-medium text-slate-400">{levelName}</span>
              <div className="flex items-baseline gap-2">
                <span className="text-xs text-slate-300">Score</span>
                <span className="font-mono-tabular font-bold text-base text-white">
                  {telemetry.score.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <div className="w-24 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      telemetry.health > 50
                        ? 'bg-emerald-400'
                        : telemetry.health > 25
                        ? 'bg-amber-400'
                        : 'bg-red-500'
                    }`}
                    style={{ width: `${telemetry.health}%` }}
                  />
                </div>
                <span className="font-mono-tabular text-[11px] text-slate-300">
                  {telemetry.health}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Top-Right Cluster: Speedometer, Nitro & Quick Controls */}
        <div className="flex flex-col items-end gap-2.5 pointer-events-auto">
          <div className="flex items-center gap-2">
            <button
              onClick={onCycleCamera}
              title="Switch Camera (C)"
              className="h-9 px-3 rounded-lg border border-white/15 flex items-center gap-1.5 text-xs font-medium text-slate-200 hover:border-amber-400 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'rgba(10, 14, 22, 0.8)' }}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{cameraLabel} (C)</span>
            </button>
            <button
              onClick={onToggleMute}
              title="Toggle Music (M)"
              className="w-9 h-9 rounded-lg border border-white/15 flex items-center justify-center text-slate-200 hover:border-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(10, 14, 22, 0.8)' }}
            >
              {musicMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onRestart}
              title="Restart Race (R)"
              className="w-9 h-9 rounded-lg border border-white/15 flex items-center justify-center text-slate-200 hover:border-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(10, 14, 22, 0.8)' }}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <SpeedometerGauge
            speedKmh={telemetry.speedKmh}
            maxSpeedKmh={telemetry.maxSpeedKmh}
            rpmRatio={telemetry.rpmRatio}
            gear={telemetry.gear}
            isNitroActive={telemetry.isNitroActive}
          />

          {/* Nitro Gauge */}
          <div
            className="w-36 px-3 py-2 rounded-lg border border-white/15 flex flex-col gap-1.5"
            style={{ backgroundColor: 'rgba(10, 14, 22, 0.82)' }}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1 font-semibold text-sky-400">
                <Flame className="w-3.5 h-3.5" />
                Nitro (Shift)
              </span>
              <span className="font-mono-tabular text-slate-200">{telemetry.nitro}%</span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  telemetry.isNitroActive ? 'bg-sky-300' : 'bg-sky-500'
                }`}
                style={{ width: `${telemetry.nitro}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Center Countdown or Status Prompts */}
      <div className="flex flex-col items-center justify-center">
        {telemetry.countdownValue > 0 && (
          <div className="flex flex-col items-center">
            <span className="font-display italic font-bold text-8xl text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.85)]">
              {telemetry.countdownValue}
            </span>
            <span className="text-sm font-semibold tracking-widest text-amber-400 mt-1">
              GET READY
            </span>
          </div>
        )}

        {telemetry.wrongWay && telemetry.countdownValue === 0 && (
          <div
            className="px-5 py-2 rounded-lg border border-red-500/60 text-red-400 font-display font-bold text-xl tracking-wider"
            style={{ backgroundColor: 'rgba(15, 10, 10, 0.86)' }}
          >
            WRONG WAY
          </div>
        )}

        {!telemetry.wrongWay && telemetry.isDrifting && (
          <div
            className="px-4 py-1 rounded-md border border-amber-400/50 text-amber-300 font-display font-bold text-sm tracking-wider"
            style={{ backgroundColor: 'rgba(10, 14, 22, 0.76)' }}
          >
            DRIFT +90/s
          </div>
        )}
      </div>

      {/* Bottom Collapsible Key Hint Strip */}
      <div className="flex flex-col items-center pointer-events-auto">
        <button
          onClick={() => setShowKeyGuide((v) => !v)}
          className="px-3 py-1 rounded-t-md border border-b-0 border-white/15 text-[11px] font-medium text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
          style={{ backgroundColor: 'rgba(10, 14, 22, 0.8)' }}
        >
          {showKeyGuide ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          <span>{showKeyGuide ? 'Hide Controls' : 'Show Controls'}</span>
        </button>

        {showKeyGuide && (
          <div
            className="px-4 py-2 rounded-lg border border-white/15 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-300"
            style={{ backgroundColor: 'rgba(10, 14, 22, 0.82)' }}
          >
            <span><strong className="text-white">W / ↑</strong> Accelerate</span>
            <span><strong className="text-white">S / ↓</strong> Brake</span>
            <span><strong className="text-white">A / D</strong> Steer</span>
            <span><strong className="text-white">Space</strong> Handbrake</span>
            <span><strong className="text-sky-300">Shift</strong> Nitro</span>
            <span><strong className="text-white">C</strong> Camera</span>
            <span><strong className="text-white">R</strong> Restart</span>
            <span><strong className="text-white">ESC</strong> Pause</span>
          </div>
        )}
      </div>
    </div>
  );
};
