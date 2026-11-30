import { CarColorOption, CarSpec, GameSettings, LevelConfig } from '../types/game';

export const CAR_MODELS: CarSpec[] = [
  {
    id: 'apex-v12',
    name: 'Apex V12 Corsa',
    category: 'Super GT',
    topSpeedKmh: 285,
    acceleration: 82,
    handling: 84,
    nitroCapacity: 80,
    aeroStyle: 'gt',
    description: 'Balanced mid-engine supercar with sharp cornering and clean aero stability.',
  },
  {
    id: 'valkyrie-gtr',
    name: 'Valkyrie GT-R',
    category: 'Track Hypercar',
    topSpeedKmh: 310,
    acceleration: 90,
    handling: 78,
    nitroCapacity: 88,
    aeroStyle: 'hyper',
    description: 'High-downforce twin-turbo powerhouse built for blistering straight-line speed.',
  },
  {
    id: 'tempest-spyder',
    name: 'Tempest Spyder',
    category: 'Lightweight Roadster',
    topSpeedKmh: 274,
    acceleration: 86,
    handling: 95,
    nitroCapacity: 85,
    aeroStyle: 'spyder',
    description: 'Featherweight chassis with razor-sharp steering response through tight chicanes.',
  },
  {
    id: 'hyperion-proto',
    name: 'Hyperion Le Mans',
    category: 'Endurance Prototype',
    topSpeedKmh: 325,
    acceleration: 94,
    handling: 88,
    nitroCapacity: 96,
    aeroStyle: 'proto',
    description: 'Le Mans endurance prototype engineered for maximum velocity and extended nitro.',
  },
];

export const CAR_COLORS: CarColorOption[] = [
  { id: 'crimson', name: 'Crimson Corsa', hex: '#dc2626', accentHex: '#111827' },
  { id: 'cobalt', name: 'Cobalt Velocity', hex: '#2563eb', accentHex: '#0f172a' },
  { id: 'solar', name: 'Solar Amber', hex: '#eab308', accentHex: '#18181b' },
  { id: 'emerald', name: 'British Emerald', hex: '#059669', accentHex: '#0f172a' },
  { id: 'pearl', name: 'Glacier Pearl', hex: '#f1f5f9', accentHex: '#dc2626' },
  { id: 'obsidian', name: 'Carbon Obsidian', hex: '#1e293b', accentHex: '#f59e0b' },
];

export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    name: 'Coastal Sunset Circuit',
    subtitle: 'Pacific Cliffs & Ocean Highway',
    theme: 'sunset',
    laps: 2,
    timeLimitSec: 150,
    aiCount: 5,
    aiSpeedFactor: 0.82,
    trafficCount: 8,
    obstacleCount: 10,
    nitroPadCount: 8,
    difficultyLabel: 'Rookie',
    targetPosition: 3,
    description:
      'Sweeping coastal highway at golden hour with alpine waterfalls, ocean vistas, and light commuter traffic.',
  },
  {
    id: 2,
    name: 'Alpine Canyon Pass',
    subtitle: 'Mountain Tunnel & High Altitude',
    theme: 'alpine',
    laps: 2,
    timeLimitSec: 160,
    aiCount: 5,
    aiSpeedFactor: 0.92,
    trafficCount: 12,
    obstacleCount: 16,
    nitroPadCount: 8,
    difficultyLabel: 'Pro',
    targetPosition: 3,
    description:
      'High-speed alpine pass featuring mountain tunnels, tighter S-bends, and aggressive rival racers.',
  },
  {
    id: 3,
    name: 'Neon Metropolis Night',
    subtitle: 'Downtown Express & Illuminated Skyline',
    theme: 'night',
    laps: 3,
    timeLimitSec: 215,
    aiCount: 5,
    aiSpeedFactor: 1.0,
    trafficCount: 16,
    obstacleCount: 22,
    nitroPadCount: 10,
    difficultyLabel: 'Legend',
    targetPosition: 3,
    description:
      'Three-lap midnight showdown through an illuminated city expressway packed with traffic and roadworks.',
  },
];

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.7,
  sfxVolume: 0.8,
  musicEnabled: true,
  graphicsQuality: 'high',
  steeringSensitivity: 1.0,
};

export const STORAGE_KEYS = {
  BEST_SCORE: 'ultimate_racing_3d_best_score_v1',
  SETTINGS: 'ultimate_racing_3d_settings_v1',
  UNLOCKED_LEVEL: 'ultimate_racing_3d_unlocked_level_v1',
};
