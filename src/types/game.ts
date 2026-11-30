export type GameScreen =
  | 'menu'
  | 'garage'
  | 'levels'
  | 'settings'
  | 'countdown'
  | 'racing'
  | 'paused'
  | 'win'
  | 'gameover';

export type CameraMode = 'chase' | 'far' | 'cockpit';

export type GraphicsQuality = 'high' | 'medium';

export interface CarSpec {
  id: string;
  name: string;
  category: string;
  topSpeedKmh: number;
  acceleration: number;
  handling: number;
  nitroCapacity: number;
  aeroStyle: 'gt' | 'hyper' | 'spyder' | 'proto';
  description: string;
}

export interface CarColorOption {
  id: string;
  name: string;
  hex: string;
  accentHex: string;
}

export interface LevelConfig {
  id: number;
  name: string;
  subtitle: string;
  theme: 'sunset' | 'alpine' | 'night';
  laps: number;
  timeLimitSec: number;
  aiCount: number;
  aiSpeedFactor: number;
  trafficCount: number;
  obstacleCount: number;
  nitroPadCount: number;
  difficultyLabel: 'Rookie' | 'Pro' | 'Legend';
  targetPosition: number;
  description: string;
}

export interface GameSettings {
  masterVolume: number;
  sfxVolume: number;
  musicEnabled: boolean;
  graphicsQuality: GraphicsQuality;
  steeringSensitivity: number;
}

export interface MinimapDot {
  x: number;
  y: number;
  isPlayer: boolean;
  color: string;
}

export interface RaceTelemetry {
  speedKmh: number;
  maxSpeedKmh: number;
  rpmRatio: number;
  gear: number;
  nitro: number; // 0..100
  isNitroActive: boolean;
  isDrifting: boolean;
  health: number; // 0..100
  lap: number;
  totalLaps: number;
  position: number;
  totalRacers: number;
  elapsedTime: number;
  remainingTime: number;
  score: number;
  countdownValue: number; // 3, 2, 1, 0 (GO!)
  cameraMode: CameraMode;
  wrongWay: boolean;
  nearMissCount: number;
  minimapPath: string;
  minimapDots: MinimapDot[];
}

export interface RaceResult {
  won: boolean;
  reason: string;
  levelId: number;
  levelName: string;
  position: number;
  totalRacers: number;
  elapsedTime: number;
  bestLapTime: number;
  score: number;
  positionBonus: number;
  timeBonus: number;
  cleanDrivingBonus: number;
  isNewBestScore: boolean;
  bestScore: number;
}
