import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';

export interface DonutSlice {
  label: string;
  value: number;
  color: string; // CSS color (token-based rgb(var(--...)))
}

/**
 * Dependency-free SVG donut chart with a legend. Colors are passed in (use
 * design-token colors). Renders an accessible summary for screen readers.
 */
export function DonutChart({
  slices,
  total: totalProp,
  centerLabel,
  size = 160,
  thickness = 22,
  className,
}: {
  slices: DonutSlice[];
  total?: number;
  centerLabel?: string;
  size?: number;
  thickness?: number;
  className?: string;
}) {
  const total = totalProp ?? slices.reduce((s, x) => s + x.value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className={cn('flex flex-col items-center gap-5 sm:flex-row sm:items-center', className)}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`Total ${formatNumber(total)}. ` + slices.map((s) => `${s.label}: ${s.value}`).join(', ')}
        className="shrink-0"
      >
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgb(var(--c-surface-sunken))" strokeWidth={thickness} />
          {total > 0 &&
            slices.map((s, i) => {
              const len = (s.value / total) * circumference;
              const dash = `${len} ${circumference - len}`;
              const el = (
                <circle
                  key={i}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={thickness}
                  strokeDasharray={dash}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                />
              );
              offset += len;
              return el;
            })}
        </g>
        <text x="50%" y="46%" textAnchor="middle" className="fill-ink text-xl font-semibold" style={{ fontSize: size * 0.18 }}>
          {formatNumber(total)}
        </text>
        {centerLabel && (
          <text x="50%" y="62%" textAnchor="middle" className="fill-ink-subtle" style={{ fontSize: size * 0.085 }}>
            {centerLabel}
          </text>
        )}
      </svg>
      <ul className="flex w-full flex-col gap-2">
        {slices.map((s, i) => (
          <li key={i} className="flex items-center gap-2.5 text-sm">
            <span aria-hidden className="h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: s.color }} />
            <span className="flex-1 truncate text-ink-muted">{s.label}</span>
            <span className="font-semibold tabular-nums text-ink">{formatNumber(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Token color helpers for charts. */
export const CHART_COLORS = {
  primary: 'rgb(var(--c-primary))',
  info: 'rgb(var(--c-info))',
  success: 'rgb(var(--c-success))',
  warning: 'rgb(var(--c-warning))',
  danger: 'rgb(var(--c-danger))',
  neutral: 'rgb(var(--c-ink-subtle))',
  violet: 'rgb(139 92 246)',
  teal: 'rgb(13 148 136)',
} as const;

export const CHART_SEQUENCE = [
  CHART_COLORS.primary,
  CHART_COLORS.info,
  CHART_COLORS.success,
  CHART_COLORS.warning,
  CHART_COLORS.violet,
  CHART_COLORS.teal,
  CHART_COLORS.danger,
  CHART_COLORS.neutral,
];
