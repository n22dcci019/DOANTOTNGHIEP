import { formatRangeVi, formatTempVi } from '../../services/mobileApi';

interface MobileThermalBarProps {
  targetMin: number;
  targetMax: number;
  currentTemp?: number | null;
}

export function MobileThermalBar({ targetMin, targetMax, currentTemp }: MobileThermalBarProps) {
  const fitsFrozen =
    targetMin >= -25 &&
    targetMax <= -15 &&
    (currentTemp === null || currentTemp === undefined || (currentTemp >= -25 && currentTemp <= -15));

  const scaleMin = -25.0;
  const scaleMax = fitsFrozen ? -15.0 : Math.max(26, targetMax, currentTemp ?? 0);

  const fraction = (value: number) => {
    const raw = (value - scaleMin) / (scaleMax - scaleMin);
    return Math.min(1, Math.max(0, raw));
  };

  const minFrac = fraction(targetMin);
  const maxFrac = fraction(targetMax);
  const curFrac = currentTemp !== null && currentTemp !== undefined ? fraction(currentTemp) : null;

  return (
    <div className="cm-thermal-wrap">
      <div className="cm-thermal-track">
        <div className="cm-thermal-gradient" />
        <div
          className="cm-thermal-target"
          style={{
            left: `${minFrac * 100}%`,
            width: `${Math.max(0, maxFrac - minFrac) * 100}%`,
          }}
        />
        {curFrac !== null && (
          <div
            className="cm-thermal-dot"
            style={{ left: `${curFrac * 100}%` }}
            title={`Hiện tại: ${formatTempVi(currentTemp)}`}
          />
        )}
      </div>
      <div className="cm-thermal-labels">
        <span>{formatTempVi(scaleMin)}</span>
        <span style={{ fontWeight: 600, color: '#0f172a' }}>
          Mục tiêu: {formatRangeVi(targetMin, targetMax)}
        </span>
        <span>{scaleMax > 0 ? `+${formatTempVi(scaleMax)}` : formatTempVi(scaleMax)}</span>
      </div>
    </div>
  );
}
