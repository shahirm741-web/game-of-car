import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { MenuOverlays } from './components/MenuOverlays';
import { RaceHud } from './components/RaceHud';
import {
  CAR_COLORS,
  CAR_MODELS,
  DEFAULT_SETTINGS,
  LEVELS,
  STORAGE_KEYS,
} from './data/gameData';
import { RacingEngine } from './three/RacingEngine';
import {
  CarColorOption,
  CarSpec,
  GameScreen,
  GameSettings,
  LevelConfig,
  RaceResult,
  RaceTelemetry,
} from './types/game';

function loadBestScore(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.BEST_SCORE);
    return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const INITIAL_TELEMETRY: RaceTelemetry = {
  speedKmh: 0,
  maxSpeedKmh: 285,
  rpmRatio: 0.15,
  gear: 1,
  nitro: 100,
  isNitroActive: false,
  isDrifting: false,
  health: 100,
  lap: 1,
  totalLaps: 2,
  position: 6,
  totalRacers: 6,
  elapsedTime: 0,
  remainingTime: 150,
  score: 0,
  countdownValue: 3,
  cameraMode: 'chase',
  wrongWay: false,
  nearMissCount: 0,
  minimapPath: '',
  minimapDots: [],
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RacingEngine | null>(null);

  const [screen, setScreen] = useState<GameScreen>('menu');
  const screenRef = useRef<GameScreen>('menu');
  screenRef.current = screen;

  const [selectedCar, setSelectedCar] = useState<CarSpec>(CAR_MODELS[0]);
  const [selectedColor, setSelectedColor] = useState<CarColorOption>(CAR_COLORS[0]);
  const [selectedLevel, setSelectedLevel] = useState<LevelConfig>(LEVELS[0]);
  const [settings, setSettings] = useState<GameSettings>(loadSettings);
  const [bestScore, setBestScore] = useState<number>(loadBestScore);
  const [telemetry, setTelemetry] = useState<RaceTelemetry>(INITIAL_TELEMETRY);
  const [lastResult, setLastResult] = useState<RaceResult | null>(null);

  const selectedCarRef = useRef(selectedCar);
  const selectedColorRef = useRef(selectedColor);
  const selectedLevelRef = useRef(selectedLevel);
  selectedCarRef.current = selectedCar;
  selectedColorRef.current = selectedColor;
  selectedLevelRef.current = selectedLevel;

  // Mount Three.js RacingEngine once
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    soundEngine.updateSettings(settings);

    const engine = new RacingEngine(
      container,
      selectedLevelRef.current,
      selectedCarRef.current,
      selectedColorRef.current,
      settings,
      bestScore,
      {
        onTelemetry: (t) => setTelemetry(t),
        onCountdownGo: () => {
          setScreen((prev) => (prev === 'countdown' ? 'racing' : prev));
        },
        onRaceFinish: (result) => {
          setLastResult(result);
          if (result.isNewBestScore) {
            setBestScore(result.bestScore);
            try {
              localStorage.setItem(STORAGE_KEYS.BEST_SCORE, String(result.bestScore));
            } catch {
              // ignore storage quota errors
            }
          }
          setScreen(result.won ? 'win' : 'gameover');
        },
      }
    );

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      soundEngine.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    soundEngine.updateSettings(next);
    engineRef.current?.updateSettings(next);
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const handleSelectCar = useCallback((car: CarSpec) => {
    soundEngine.unlock();
    setSelectedCar(car);
    engineRef.current?.setCarAndColor(car, selectedColorRef.current);
  }, []);

  const handleSelectColor = useCallback((color: CarColorOption) => {
    soundEngine.unlock();
    setSelectedColor(color);
    engineRef.current?.setCarAndColor(selectedCarRef.current, color);
  }, []);

  const handleSelectLevel = useCallback((level: LevelConfig) => {
    soundEngine.unlock();
    setSelectedLevel(level);
    engineRef.current?.setLevelPreview(level);
  }, []);

  const handleStartRace = useCallback((levelOverride?: LevelConfig) => {
    soundEngine.unlock();
    const lvl = levelOverride || selectedLevelRef.current;
    if (levelOverride) {
      setSelectedLevel(levelOverride);
    }
    setLastResult(null);
    setScreen('countdown');
    engineRef.current?.startRace(lvl, selectedCarRef.current, selectedColorRef.current);
  }, []);

  const handlePauseRace = useCallback(() => {
    if (screenRef.current === 'racing' || screenRef.current === 'countdown') {
      engineRef.current?.pauseRace();
      engineRef.current?.clearAllInputs();
      setScreen('paused');
    }
  }, []);

  const handleResumeRace = useCallback(() => {
    if (screenRef.current === 'paused') {
      engineRef.current?.resumeRace();
      setScreen(telemetry.countdownValue > 0 ? 'countdown' : 'racing');
    }
  }, [telemetry.countdownValue]);

  const handleRestartRace = useCallback(() => {
    handleStartRace(selectedLevelRef.current);
  }, [handleStartRace]);

  const handleExitToMenu = useCallback(() => {
    engineRef.current?.clearAllInputs();
    engineRef.current?.setShowcaseMode();
    setScreen('menu');
  }, []);

  const handleCycleCamera = useCallback(() => {
    engineRef.current?.cycleCamera();
  }, []);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    handleUpdateSettings({ ...settings, musicEnabled: !settings.musicEnabled });
  }, [handleUpdateSettings, settings]);

  // Desktop Keyboard Controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const activeScreen = screenRef.current;

      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        if (activeScreen === 'racing' || activeScreen === 'countdown') {
          e.preventDefault();
        }
      }

      if (code === 'Escape') {
        if (activeScreen === 'racing' || activeScreen === 'countdown') {
          handlePauseRace();
        } else if (activeScreen === 'paused') {
          handleResumeRace();
        } else if (activeScreen === 'garage' || activeScreen === 'levels' || activeScreen === 'settings') {
          setScreen('menu');
        }
        return;
      }

      if (code === 'KeyR' && !e.repeat) {
        if (
          activeScreen === 'racing' ||
          activeScreen === 'paused' ||
          activeScreen === 'win' ||
          activeScreen === 'gameover'
        ) {
          handleRestartRace();
        }
        return;
      }

      if (code === 'KeyC' && !e.repeat) {
        if (activeScreen === 'racing' || activeScreen === 'countdown') {
          handleCycleCamera();
        }
        return;
      }

      if (code === 'KeyM' && !e.repeat) {
        handleToggleMute();
        return;
      }

      const eng = engineRef.current;
      if (!eng) return;

      if (code === 'KeyW' || code === 'ArrowUp') eng.setInputKey('up', true);
      if (code === 'KeyS' || code === 'ArrowDown') eng.setInputKey('down', true);
      if (code === 'KeyA' || code === 'ArrowLeft') eng.setInputKey('left', true);
      if (code === 'KeyD' || code === 'ArrowRight') eng.setInputKey('right', true);
      if (code === 'Space') eng.setInputKey('handbrake', true);
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyN') {
        eng.setInputKey('nitro', true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') eng.setInputKey('up', false);
      if (code === 'KeyS' || code === 'ArrowDown') eng.setInputKey('down', false);
      if (code === 'KeyA' || code === 'ArrowLeft') eng.setInputKey('left', false);
      if (code === 'KeyD' || code === 'ArrowRight') eng.setInputKey('right', false);
      if (code === 'Space') eng.setInputKey('handbrake', false);
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyN') {
        eng.setInputKey('nitro', false);
      }
    };

    const onBlur = () => {
      engineRef.current?.clearAllInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleCycleCamera, handlePauseRace, handleRestartRace, handleResumeRace, handleToggleMute]);

  const isInRace = screen === 'countdown' || screen === 'racing' || screen === 'paused';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#090d16]">
      {/* Dedicated Three.js WebGL Mount Container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0" />

      {/* In-Race Telemetry HUD */}
      {isInRace && (
        <RaceHud
          telemetry={telemetry}
          levelName={selectedLevel.name}
          musicMuted={!settings.musicEnabled}
          onPause={handlePauseRace}
          onRestart={handleRestartRace}
          onCycleCamera={handleCycleCamera}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Menus, Garage, Levels, Settings, Pause, Win, Game Over */}
      <MenuOverlays
        screen={screen}
        selectedCar={selectedCar}
        selectedColor={selectedColor}
        selectedLevel={selectedLevel}
        settings={settings}
        bestScore={bestScore}
        lastResult={lastResult}
        onNavigate={(next) => {
          soundEngine.unlock();
          setScreen(next);
        }}
        onSelectCar={handleSelectCar}
        onSelectColor={handleSelectColor}
        onSelectLevel={handleSelectLevel}
        onUpdateSettings={handleUpdateSettings}
        onStartRace={handleStartRace}
        onResumeRace={handleResumeRace}
        onRestartRace={handleRestartRace}
        onExitToMenu={handleExitToMenu}
      />
    </div>
  );
}
