import React from 'react';

interface SpeedometerGaugeProps {
  speedKmh: number;
  maxSpeedKmh: number;
  rpmRatio: number;
  gear: number;
  isNitroActive: boolean;
}

export const SpeedometerGauge: React.FC<SpeedometerGaugeProps> = ({
  speedKmh,
  maxSpeedKmh,
  rpmRatio,
  gear,
  isNitroActive,
}) => {
  // Arc sweeps from 135 deg to 405 deg (270 deg total)
  const startAngle = 135;
  const totalSweep = 270;
  const clampedRatio = Math.min(1.15, Math.max(0, speedKmh / Math.max(200, maxSpeedKmh)));
  const needleAngle = startAngle + clampedRatio * totalSweep * 0.88;

  const radius = 58;
  const cx = 72;
  const cy = 72;
  const circumference = 2 * Math.PI * radius;
  const arcLength = (totalSweep / 360) * circumference;
  const activeLength = Math.min(arcLength, arcLength * (rpmRatio * 0.92));

  const ticks = [0, 1, 2, 3, 4, 5, 6, 7, 8];

  return (
    <div
      className="relative w-36 h-36 rounded-full border border-white/15 flex items-center justify-center shadow-lg"
      style={{ backgroundColor: 'rgba(10, 14, 22, 0.82)' }}
    >
      <svg viewBox="0 0 144 144" className="w-full h-full">
        {/* Background track */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="8"
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeLinecap="round"
          transform={`rotate(${startAngle} ${cx} ${cy})`}
        />

        {/* Active RPM Arc */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={isNitroActive ? '#38bdf8' : rpmRatio > 0.82 ? '#ef4444' : '#f59e0b'}
          strokeWidth="8"
          strokeDasharray={`${activeLength} ${circumference}`}
          strokeLinecap="round"
          transform={`rotate(${startAngle} ${cx} ${cy})`}
        />

        {/* Tick marks */}
        {ticks.map((t) => {
          const frac = t / 8;
          const deg = startAngle + frac * totalSweep;
          const rad = (deg * Math.PI) / 180;
          const x1 = cx + Math.cos(rad) * 44;
          const y1 = cy + Math.sin(rad) * 44;
          const x2 = cx + Math.cos(rad) * 51;
          const y2 = cy + Math.sin(rad) * 51;
          const isRedline = t >= 7;
          return (
            <line
              key={t}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={isRedline ? '#ef4444' : 'rgba(248,250,252,0.55)'}
              strokeWidth={isRedline ? 2.2 : 1.5}
            />
          );
        })}

        {/* Speed Needle */}
        <g transform={`rotate(${needleAngle} ${cx} ${cy})`}>
          <line
            x1={cx}
            y1={cy}
            x2={cx + 46}
            y2={cy}
            stroke="#ef4444"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx={cx} cy={cy} r="4.5" fill="#f8fafc" />
        </g>
      </svg>

      {/* Center Digital Speed Readout */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pt-5 pointer-events-none">
        <span className="font-display italic font-bold text-3xl leading-none tracking-tight text-white tabular-nums">
          {speedKmh}
        </span>
        <span className="text-[10px] font-semibold tracking-wider text-slate-300 mt-0.5">
          KM/H · G{gear}
        </span>
      </div>
    </div>
  );
};
