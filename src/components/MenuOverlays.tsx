import React from 'react';
import {
  Play,
  Car,
  Map as MapIcon,
  Settings,
  Trophy,
  RotateCcw,
  Volume2,
  VolumeX,
  ArrowLeft,
  ArrowRight,
  Flag,
  AlertTriangle,
} from 'lucide-react';
import { CAR_COLORS, CAR_MODELS, LEVELS } from '../data/gameData';
import {
  CarColorOption,
  CarSpec,
  GameScreen,
  GameSettings,
  LevelConfig,
  RaceResult,
} from '../types/game';
import { formatRaceTime } from './RaceHud';

interface MenuOverlaysProps {
  screen: GameScreen;
  selectedCar: CarSpec;
  selectedColor: CarColorOption;
  selectedLevel: LevelConfig;
  settings: GameSettings;
  bestScore: number;
  lastResult: RaceResult | null;
  onNavigate: (screen: GameScreen) => void;
  onSelectCar: (car: CarSpec) => void;
  onSelectColor: (color: CarColorOption) => void;
  onSelectLevel: (level: LevelConfig) => void;
  onUpdateSettings: (next: GameSettings) => void;
  onStartRace: (levelOverride?: LevelConfig) => void;
  onResumeRace: () => void;
  onRestartRace: () => void;
  onExitToMenu: () => void;
}

const StatBar: React.FC<{ label: string; value: number; max?: number; accent?: string }> = ({
  label,
  value,
  max = 100,
  accent = 'bg-amber-400',
}) => {
  const pct = Math.min(100, Math.max(8, (value / max) * 100));
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-xs">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono-tabular font-semibold text-slate-200">{value}</span>
      </div>
      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <div className={`h-full ${accent}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

export const MenuOverlays: React.FC<MenuOverlaysProps> = ({
  screen,
  selectedCar,
  selectedColor,
  selectedLevel,
  settings,
  bestScore,
  lastResult,
  onNavigate,
  onSelectCar,
  onSelectColor,
  onSelectLevel,
  onUpdateSettings,
  onStartRace,
  onResumeRace,
  onRestartRace,
  onExitToMenu,
}) => {
  if (screen === 'racing' || screen === 'countdown') {
    return null;
  }

  // MAIN MENU — Left column panel leaving the right/center 3D car showcase clearly visible!
  if (screen === 'menu') {
    return (
      <div className="fixed inset-0 z-20 flex items-center justify-between p-6 md:p-12 pointer-events-none">
        <div
          className="w-full max-w-md rounded-xl border border-white/15 p-7 flex flex-col gap-6 pointer-events-auto shadow-2xl"
          style={{ backgroundColor: 'rgba(9, 13, 22, 0.88)' }}
        >
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold tracking-widest text-amber-400">
              3D DESKTOP MOTORSPORT
            </span>
            <h1 className="font-display italic font-bold text-4xl md:text-5xl leading-none tracking-tight text-white">
              ULTIMATE RACING 3D
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-300 mt-1">
              <span>{selectedCar.name}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedLevel.name}</span>
            </div>
          </div>

          {/* Primary Start Game CTA */}
          <button
            onClick={() => onStartRace()}
            className="w-full py-4 px-6 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xl tracking-wide flex items-center justify-center gap-2.5 transition-colors cursor-pointer shadow-lg"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>START GAME</span>
          </button>

          {/* Secondary Navigation */}
          <div className="grid grid-cols-1 gap-2.5">
            <button
              onClick={() => onNavigate('garage')}
              className="w-full py-3 px-4 rounded-lg border border-white/15 bg-slate-900/70 hover:border-amber-400/70 text-white font-medium text-sm flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Car className="w-4 h-4 text-amber-400" />
                Car Selection
              </span>
              <span className="text-xs text-slate-400">{selectedColor.name}</span>
            </button>

            <button
              onClick={() => onNavigate('levels')}
              className="w-full py-3 px-4 rounded-lg border border-white/15 bg-slate-900/70 hover:border-amber-400/70 text-white font-medium text-sm flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <MapIcon className="w-4 h-4 text-sky-400" />
                Circuits & Levels
              </span>
              <span className="text-xs text-slate-400">
                Level {selectedLevel.id} · {selectedLevel.difficultyLabel}
              </span>
            </button>

            <button
              onClick={() => onNavigate('settings')}
              className="w-full py-3 px-4 rounded-lg border border-white/15 bg-slate-900/70 hover:border-amber-400/70 text-white font-medium text-sm flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Settings className="w-4 h-4 text-slate-300" />
                Settings & Audio
              </span>
              <span className="text-xs text-slate-400">
                {settings.musicEnabled ? 'Music On' : 'Muted'}
              </span>
            </button>
          </div>

          {/* Best Score & Controls Footer */}
          <div className="pt-4 border-t border-white/10 flex flex-col gap-3">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-slate-300">
                <Trophy className="w-4 h-4 text-amber-400" />
                Best Score
              </span>
              <span className="font-mono-tabular font-bold text-white">
                {bestScore.toLocaleString()}
              </span>
            </div>
            <div className="text-xs text-slate-400 leading-relaxed">
              Drive: W / Arrows · Drift: Space · Nitro: Shift · Camera: C · Pause: ESC
            </div>
          </div>
        </div>
      </div>
    );
  }

  // CAR SELECTION GARAGE — Sleek bottom dock so the 3D car remains 100% unobstructed in the center!
  if (screen === 'garage') {
    return (
      <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 pointer-events-none">
        {/* Top Bar */}
        <div className="flex items-center justify-between pointer-events-auto">
          <button
            onClick={() => onNavigate('menu')}
            className="px-4 py-2.5 rounded-lg border border-white/15 text-sm font-medium text-white hover:border-amber-400 flex items-center gap-2 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(9, 13, 22, 0.85)' }}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Menu</span>
          </button>

          <div
            className="px-5 py-2.5 rounded-lg border border-white/15 flex items-center gap-4"
            style={{ backgroundColor: 'rgba(9, 13, 22, 0.85)' }}
          >
            <span className="font-display font-bold text-lg text-white">
              {selectedCar.name}
            </span>
            <span className="text-slate-400 text-xs">{selectedCar.category}</span>
          </div>

          <button
            onClick={() => onStartRace()}
            className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm tracking-wide flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Race This Car</span>
          </button>
        </div>

        {/* Bottom Dock */}
        <div
          className="w-full max-w-5xl mx-auto rounded-xl border border-white/15 p-5 pointer-events-auto shadow-2xl flex flex-col gap-4"
          style={{ backgroundColor: 'rgba(9, 13, 22, 0.88)' }}
        >
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            {CAR_MODELS.map((car) => {
              const active = car.id === selectedCar.id;
              return (
                <button
                  key={car.id}
                  onClick={() => onSelectCar(car)}
                  className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-white/10 bg-slate-900/60 hover:border-white/30'
                  }`}
                >
                  <div className="font-display font-bold text-base text-white">{car.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{car.category} · {car.topSpeedKmh} km/h</div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center pt-2 border-t border-white/10">
            <div className="md:col-span-5 flex flex-col gap-2">
              <div className="text-xs font-medium text-slate-300">
                Paint Finish — <span className="text-white">{selectedColor.name}</span>
              </div>
              <div className="flex items-center gap-2.5">
                {CAR_COLORS.map((col) => {
                  const active = col.id === selectedColor.id;
                  return (
                    <button
                      key={col.id}
                      onClick={() => onSelectColor(col)}
                      title={col.name}
                      className={`w-9 h-9 rounded-lg border-2 transition-transform cursor-pointer ${
                        active ? 'border-amber-400 scale-110' : 'border-white/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: col.hex }}
                    />
                  );
                })}
              </div>
              <p className="text-xs text-slate-400 mt-1">{selectedCar.description}</p>
            </div>

            <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <StatBar label="Top Speed" value={selectedCar.topSpeedKmh} max={340} accent="bg-amber-400" />
              <StatBar label="Acceleration" value={selectedCar.acceleration} max={100} accent="bg-emerald-400" />
              <StatBar label="Handling" value={selectedCar.handling} max={100} accent="bg-sky-400" />
              <StatBar label="Nitro Cap" value={selectedCar.nitroCapacity} max={100} accent="bg-indigo-400" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // LEVELS SELECTION
  if (screen === 'levels') {
    return (
      <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 pointer-events-none">
        <div className="flex items-center justify-between pointer-events-auto">
          <button
            onClick={() => onNavigate('menu')}
            className="px-4 py-2.5 rounded-lg border border-white/15 text-sm font-medium text-white hover:border-amber-400 flex items-center gap-2 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(9, 13, 22, 0.85)' }}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Menu</span>
          </button>

          <button
            onClick={() => onStartRace()}
            className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm tracking-wide flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Start Level {selectedLevel.id}</span>
          </button>
        </div>

        <div
          className="w-full max-w-5xl mx-auto rounded-xl border border-white/15 p-5 pointer-events-auto shadow-2xl"
          style={{ backgroundColor: 'rgba(9, 13, 22, 0.88)' }}
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {LEVELS.map((lvl) => {
              const active = lvl.id === selectedLevel.id;
              return (
                <button
                  key={lvl.id}
                  onClick={() => onSelectLevel(lvl)}
                  className={`p-4 rounded-lg border text-left flex flex-col justify-between gap-3 transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-white/10 bg-slate-900/60 hover:border-white/30'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-amber-400 font-semibold">
                      <span>LEVEL {lvl.id}</span>
                      <span>{lvl.difficultyLabel}</span>
                    </div>
                    <h3 className="font-display font-bold text-lg text-white mt-1">
                      {lvl.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {lvl.description}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-slate-300 tabular-nums">
                    <span>{lvl.laps} Laps · {lvl.timeLimitSec}s Limit</span>
                    <span>Top {lvl.targetPosition} to Win</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // SETTINGS MENU
  if (screen === 'settings') {
    return (
      <div className="fixed inset-0 z-20 flex items-center justify-center p-6 pointer-events-none">
        <div
          className="w-full max-w-lg rounded-xl border border-white/15 p-7 pointer-events-auto shadow-2xl flex flex-col gap-5"
          style={{ backgroundColor: 'rgba(9, 13, 22, 0.92)' }}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-2xl text-white">Settings & Audio</h2>
            <button
              onClick={() => onNavigate('menu')}
              className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-slate-200 hover:border-amber-400 cursor-pointer"
            >
              Done
            </button>
          </div>

          <div className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-300">Master Volume</span>
                <span className="font-mono-tabular text-white">
                  {Math.round(settings.masterVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, masterVolume: parseFloat(e.target.value) })
                }
                className="accent-amber-500 cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-300">Engine & Collision SFX</span>
                <span className="font-mono-tabular text-white">
                  {Math.round(settings.sfxVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, sfxVolume: parseFloat(e.target.value) })
                }
                className="accent-amber-500 cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-300">Steering Sensitivity</span>
                <span className="font-mono-tabular text-white">
                  {settings.steeringSensitivity.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.5}
                step={0.1}
                value={settings.steeringSensitivity}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    steeringSensitivity: parseFloat(e.target.value),
                  })
                }
                className="accent-amber-500 cursor-pointer"
              />
            </label>

            <div className="flex items-center justify-between py-2 border-t border-white/10">
              <span className="text-sm text-slate-300">Racing Background Music</span>
              <button
                onClick={() =>
                  onUpdateSettings({ ...settings, musicEnabled: !settings.musicEnabled })
                }
                className={`px-4 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                  settings.musicEnabled
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                    : 'border-white/15 bg-slate-900 text-slate-400'
                }`}
              >
                {settings.musicEnabled ? (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>Enabled</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>Muted</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between py-2 border-t border-white/10">
              <span className="text-sm text-slate-300">Graphics & Shadows</span>
              <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-white/10">
                {(['high', 'medium'] as const).map((q) => (
                  <button
                    key={q}
                    onClick={() => onUpdateSettings({ ...settings, graphicsQuality: q })}
                    className={`px-3 py-1 rounded text-xs font-medium capitalize cursor-pointer ${
                      settings.graphicsQuality === q
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // PAUSE OVERLAY
  if (screen === 'paused') {
    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center p-6"
        style={{ backgroundColor: 'rgba(6, 9, 16, 0.72)' }}
      >
        <div
          className="w-full max-w-sm rounded-xl border border-white/15 p-7 flex flex-col gap-4 shadow-2xl"
          style={{ backgroundColor: 'rgba(10, 14, 22, 0.95)' }}
        >
          <h2 className="font-display italic font-bold text-3xl text-white text-center">
            RACE PAUSED
          </h2>
          <p className="text-xs text-slate-400 text-center">
            {selectedLevel.name} · {selectedCar.name}
          </p>

          <button
            onClick={onResumeRace}
            className="w-full py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Resume Race (ESC)</span>
          </button>

          <button
            onClick={onRestartRace}
            className="w-full py-3 rounded-lg border border-white/15 bg-slate-900 hover:border-amber-400 text-white font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Level (R)</span>
          </button>

          <button
            onClick={() =>
              onUpdateSettings({ ...settings, musicEnabled: !settings.musicEnabled })
            }
            className="w-full py-3 rounded-lg border border-white/15 bg-slate-900 hover:border-amber-400 text-white font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {settings.musicEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-red-400" />}
            <span>Music: {settings.musicEnabled ? 'On' : 'Muted'}</span>
          </button>

          <button
            onClick={onExitToMenu}
            className="w-full py-3 rounded-lg border border-white/10 text-slate-300 hover:text-white hover:border-white/25 text-sm font-medium cursor-pointer"
          >
            Exit to Main Menu
          </button>
        </div>
      </div>
    );
  }

  // WIN / GAME OVER SCREEN
  if ((screen === 'win' || screen === 'gameover') && lastResult) {
    const isWin = lastResult.won;
    const nextLevel = LEVELS.find((l) => l.id === lastResult.levelId + 1);

    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center p-6"
        style={{ backgroundColor: 'rgba(6, 9, 16, 0.78)' }}
      >
        <div
          className="w-full max-w-lg rounded-xl border border-white/15 p-7 flex flex-col gap-5 shadow-2xl"
          style={{ backgroundColor: 'rgba(10, 14, 22, 0.96)' }}
        >
          <div className="flex flex-col items-center text-center gap-2">
            {isWin ? (
              <div className="w-14 h-14 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-400">
                <Flag className="w-7 h-7" />
              </div>
            ) : (
              <div className="w-14 h-14 rounded-full bg-red-500/20 border border-red-400/50 flex items-center justify-center text-red-400">
                <AlertTriangle className="w-7 h-7" />
              </div>
            )}

            <h2
              className={`font-display italic font-bold text-4xl ${
                isWin ? 'text-amber-400' : 'text-red-400'
              }`}
            >
              {isWin ? 'VICTORY!' : 'GAME OVER'}
            </h2>
            <p className="text-sm text-slate-300">{lastResult.reason}</p>
          </div>

          <div className="grid grid-cols-3 gap-3 py-3 border-y border-white/10 text-center">
            <div>
              <div className="text-xs text-slate-400">Position</div>
              <div className="font-display font-bold text-2xl text-white tabular-nums">
                P{lastResult.position}
                <span className="text-sm text-slate-400">/{lastResult.totalRacers}</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Race Time</div>
              <div className="font-mono-tabular font-bold text-lg text-white mt-1">
                {formatRaceTime(lastResult.elapsedTime)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Best Lap</div>
              <div className="font-mono-tabular font-bold text-lg text-white mt-1">
                {formatRaceTime(lastResult.bestLapTime)}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 text-sm">
            <div className="flex justify-between text-slate-300">
              <span>Position Bonus</span>
              <span className="font-mono-tabular">+{lastResult.positionBonus.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Time Remaining Bonus</span>
              <span className="font-mono-tabular">+{lastResult.timeBonus.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Clean Driving & Near Misses</span>
              <span className="font-mono-tabular">+{lastResult.cleanDrivingBonus.toLocaleString()}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-white/10 text-base font-bold text-white">
              <span className="flex items-center gap-2">
                Total Score
                {lastResult.isNewBestScore && (
                  <span className="text-xs font-semibold text-amber-400">NEW BEST!</span>
                )}
              </span>
              <span className="font-mono-tabular text-amber-400">
                {lastResult.score.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            {isWin && nextLevel ? (
              <button
                onClick={() => {
                  onSelectLevel(nextLevel);
                  onStartRace(nextLevel);
                }}
                className="flex-1 py-3.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Next: Level {nextLevel.id}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={onRestartRace}
                className="flex-1 py-3.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Try Again (R)</span>
              </button>
            )}

            <button
              onClick={onRestartRace}
              className="py-3.5 px-4 rounded-lg border border-white/15 bg-slate-900 hover:border-amber-400 text-white font-medium text-sm cursor-pointer"
            >
              Replay
            </button>

            <button
              onClick={onExitToMenu}
              className="py-3.5 px-4 rounded-lg border border-white/15 bg-slate-900 hover:border-white/35 text-slate-200 font-medium text-sm cursor-pointer"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
