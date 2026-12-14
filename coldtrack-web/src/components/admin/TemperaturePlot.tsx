import { useEffect, useId, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { numberVi, temperatureVi } from '../../services/adminTypes';
import type { LiveTelemetryPoint } from '../../services/devicesApi';
import { deviceTime, formatDateTimeVi } from './deviceFormat';

type Props = {
  points: LiveTelemetryPoint[];
  from: number;
  to: number;
  live: boolean;
  onPan: (fraction: number) => void;
};

const left = 60;
const top = 16;
const bottom = 180;

export function TemperaturePlot({ points, from, to, live, onPan }: Props) {
  const id = useId();
  const plot = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; startX: number } | null>(null);
  const [width, setWidth] = useState(640);
  const [offset, setOffset] = useState(0);
  const [focusX, setFocusX] = useState<number | null>(null);

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(220, entry.contentRect.width)));
    observer.observe(plot.current!);
    return () => observer.disconnect();
  }, []);

  const right = width - 14;
  const span = right - left;
  const valid = points.filter((row): row is LiveTelemetryPoint & { temperature_c: number } =>
    row.temperature_c !== null,
  ).reverse();
  const values = valid.map(row => row.temperature_c);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = Math.max(1, (max - min) * 0.15);
  const low = Math.floor((min - pad) * 10) / 10;
  const high = Math.ceil((max + pad) * 10) / 10;
  const y = (value: number) => bottom - (value - low) / (high - low) * (bottom - top);
  const samples = valid.map(row => ({
    row,
    x: left + (Date.parse(row.received_at) - from) / (to - from) * span,
    y: y(row.temperature_c),
  }));
  const line = samples.map(point => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
  const divisions = Math.max(1, Math.min(6, Math.floor(span / 95)));
  const selected = focusX == null || !samples.length ? null : samples.reduce((near, point) =>
    Math.abs(point.x - focusX) < Math.abs(near.x - focusX) ? point : near,
  );

  function position(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return (event.clientX - box.left) * width / (box.width || width);
  }

  function begin(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0 || drag.current) return;
    const startX = position(event);
    drag.current = { id: event.pointerId, startX };
    event.currentTarget.setPointerCapture(event.pointerId);
    setFocusX(startX);
  }

  function move(event: PointerEvent<SVGSVGElement>) {
    const x = position(event);
    if (!drag.current) {
      if (event.pointerType === 'mouse') setFocusX(x);
      return;
    }
    if (drag.current.id !== event.pointerId) return;
    const dx = x - drag.current.startX;
    if (Math.abs(dx) > 5) {
      setOffset(live ? Math.max(0, dx) : dx);
      setFocusX(null);
    }
  }

  function cancel() {
    drag.current = null;
    setOffset(0);
    setFocusX(null);
  }

  function finish(event: PointerEvent<SVGSVGElement>) {
    if (event.pointerId !== drag.current?.id) return;
    const x = position(event);
    const dx = x - drag.current.startX;
    cancel();
    if (Math.abs(dx) <= 5) setFocusX(x);
    else if (!live || dx > 0) onPan(Math.max(-1, Math.min(1, -dx / span)));
  }

  return (
    <div className="temperature-plot" ref={plot}>
      <svg
        viewBox={`0 0 ${width} 215`}
        role="img"
        aria-label={`Biểu đồ nhiệt độ ${live ? 'trực tiếp' : 'lịch sử'} từ thiết bị, dao động từ ${temperatureVi(min)} đến ${temperatureVi(max)}`}
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={cancel}
        onPointerLeave={event => {
          if (!drag.current && event.pointerType === 'mouse') setFocusX(null);
        }}
      >
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
          </linearGradient>
          <clipPath id={`${id}-clip`}>
            <rect x={left - 6} width={span + 12} height="215" />
          </clipPath>
        </defs>
        {[low, (low + high) / 2, high].map(tick => (
          <g key={tick}>
            <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} stroke="#cbd5e1" strokeDasharray="4 4" />
            <text x="0" y={y(tick) + 4}>{numberVi(tick, 1)}°C</text>
          </g>
        ))}
        <g clipPath={`url(#${id}-clip)`}>
          <g transform={`translate(${offset},0)`}>
            {samples.length > 1 && (
              <>
                <polygon points={`${samples[0].x},${bottom} ${line} ${samples.at(-1)!.x},${bottom}`} fill={`url(#${id})`} />
                <polyline points={line} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinejoin="round" />
              </>
            )}
            {samples.map(({ x, y, row }, index) => {
              const last = index === samples.length - 1;
              if (!last && samples.length > span / 7) return null;
              return <circle key={row.id} cx={x} cy={y} r={last ? 4.5 : 3} fill="#2563eb" stroke="white" />;
            })}
          </g>
          {selected && (
            <>
              <line x1={selected.x} x2={selected.x} y1={top} y2={bottom} stroke="#2563eb" strokeDasharray="3 3" />
              <circle cx={selected.x} cy={selected.y} r="5" stroke="white" strokeWidth="2" fill="#1d4ed8" />
            </>
          )}
        </g>
        {Array.from({ length: divisions + 1 }, (_, index) => (
          <text
            key={index}
            x={left + span * index / divisions}
            y="204"
            textAnchor={index === 0 ? 'start' : index === divisions ? 'end' : 'middle'}
          >
            {deviceTime.format(from + (index / divisions - offset / span) * (to - from))}
          </text>
        ))}
      </svg>
      {selected && (
        <div className="temperature-tip" style={{ left: Math.max(0, Math.min(width - 190, selected.x - 95)) }}>
          <strong>{temperatureVi(selected.row.temperature_c)}</strong> · #{selected.row.sequence_no ?? '—'}
          <div>Nhận {formatDateTimeVi(selected.row.received_at)}</div>
          {selected.row.measured_at_device && <div>Đo {formatDateTimeVi(selected.row.measured_at_device)}</div>}
        </div>
      )}
    </div>
  );
}
