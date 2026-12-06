/**
 * Chart primitives — hand-rolled SVG so they render on the server with no
 * client bundle, animation library or chart dependency.
 *
 * Every chart is decorative-plus-accessible: the figure carries a summary
 * aria-label and the numbers are also printed in the surrounding markup, so
 * screen readers never depend on the drawing.
 */

export type ChartTone = "violet" | "peach" | "mint" | "pink" | "amber" | "ink" | "slate";

export const CHART_COLORS: Record<ChartTone, string> = {
  violet: "#6b5cff",
  peach: "#ff9166",
  mint: "#35c2a0",
  pink: "#ef9bd0",
  amber: "#f6b93b",
  ink: "#2a2150",
  slate: "#c9c2dd",
};

const TONE_ORDER: ChartTone[] = ["violet", "peach", "mint", "pink", "amber", "slate"];

function toneColor(tone: ChartTone | undefined, index: number): string {
  if (tone) return CHART_COLORS[tone];
  return CHART_COLORS[TONE_ORDER[index % TONE_ORDER.length]];
}

/* -------------------------------------------------------------------------- */
/* Legend                                                                     */
/* -------------------------------------------------------------------------- */

export type LegendItem = { label: string; value?: string | number; tone?: ChartTone; color?: string };

export function ChartLegend({ items }: { items: LegendItem[] }) {
  return (
    <div className="chart-legend">
      {items.map((item, index) => (
        <span key={item.label} className="chart-legend-item">
          <span className="chart-dot" style={{ background: item.color ?? toneColor(item.tone, index) }} />
          {item.label}
          {item.value !== undefined ? <span className="chart-legend-value">{item.value}</span> : null}
        </span>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Donut                                                                      */
/* -------------------------------------------------------------------------- */

export type DonutSegment = { label: string; value: number; tone?: ChartTone; color?: string };

export function DonutChart({
  segments,
  centerValue,
  centerLabel,
  size = 172,
  thickness = 18,
  ariaLabel,
}: {
  segments: DonutSegment[];
  centerValue?: string | number;
  centerLabel?: string;
  size?: number;
  thickness?: number;
  ariaLabel?: string;
}) {
  const total = segments.reduce((sum, segment) => sum + Math.max(0, segment.value), 0);
  const radius = (size - thickness) / 2;
  const safe = total > 0 ? segments.filter((segment) => segment.value > 0) : [];
  let offset = 0;

  return (
    <figure className="chart-figure" style={{ alignItems: "center" }}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        className="chart-svg"
        role="img"
        aria-label={ariaLabel ?? "Distribution chart"}
        style={{ maxWidth: size }}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(35,24,80,0.06)"
          strokeWidth={thickness}
        />
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {safe.map((segment, index) => {
            const percent = (segment.value / total) * 100;
            const dash = Math.max(percent - 1.4, 0.6);
            const dashOffset = -offset;
            offset += percent;
            return (
              <circle
                key={segment.label}
                className="donut-segment"
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={segment.color ?? toneColor(segment.tone, index)}
                strokeWidth={thickness}
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray={`${dash} 100`}
                strokeDashoffset={dashOffset}
                style={{ ["--i" as string]: index }}
              >
                <title>{`${segment.label}: ${segment.value}`}</title>
              </circle>
            );
          })}
        </g>
        {centerValue !== undefined ? (
          <text x="50%" y="49%" textAnchor="middle" className="chart-center-value">
            {centerValue}
          </text>
        ) : null}
        {centerLabel ? (
          <text x="50%" y="63%" textAnchor="middle" className="chart-center-label">
            {centerLabel}
          </text>
        ) : null}
      </svg>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* Grouped bars                                                               */
/* -------------------------------------------------------------------------- */

export type BarGroup = { label: string; values: number[] };

export function BarChart({
  groups,
  series,
  height = 190,
  showValues = true,
  ariaLabel,
}: {
  groups: BarGroup[];
  series: { label: string; tone?: ChartTone; color?: string }[];
  height?: number;
  showValues?: boolean;
  ariaLabel?: string;
}) {
  const width = 340;
  const padX = 8;
  const padTop = 18;
  const axisHeight = 26;
  const plotHeight = height - padTop - axisHeight;
  const maxValue = Math.max(1, ...groups.flatMap((group) => group.values));
  const groupWidth = groups.length > 0 ? (width - padX * 2) / groups.length : width;
  const barGap = 4;
  const barWidth = Math.max(
    6,
    Math.min(20, (groupWidth * 0.62 - barGap * (series.length - 1)) / Math.max(1, series.length)),
  );
  const gridLines = 4;

  return (
    <figure className="chart-figure">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label={ariaLabel ?? "Bar chart"}
      >
        <g>
          {Array.from({ length: gridLines + 1 }, (_, index) => {
            const y = padTop + (plotHeight / gridLines) * index;
            return (
              <line key={index} x1={padX} x2={width - padX} y1={y} y2={y} className="chart-grid-line" />
            );
          })}
        </g>

        {groups.map((group, groupIndex) => {
          const totalBars = series.length;
          const clusterWidth = barWidth * totalBars + barGap * (totalBars - 1);
          const startX = padX + groupWidth * groupIndex + (groupWidth - clusterWidth) / 2;
          return (
            <g key={group.label}>
              {group.values.map((value, seriesIndex) => {
                const barHeight = Math.max(value > 0 ? 3 : 0, (value / maxValue) * plotHeight);
                const x = startX + seriesIndex * (barWidth + barGap);
                const y = padTop + plotHeight - barHeight;
                return (
                  <g key={seriesIndex}>
                    <rect
                      className="chart-bar"
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barHeight}
                      rx={Math.min(7, barWidth / 2)}
                      fill={series[seriesIndex].color ?? toneColor(series[seriesIndex].tone, seriesIndex)}
                      style={{ ["--i" as string]: groupIndex * series.length + seriesIndex }}
                    >
                      <title>{`${group.label} · ${series[seriesIndex].label}: ${value}`}</title>
                    </rect>
                    {showValues && value > 0 ? (
                      <text
                        x={x + barWidth / 2}
                        y={y - 6}
                        textAnchor="middle"
                        className="chart-value-label"
                      >
                        {value}
                      </text>
                    ) : null}
                  </g>
                );
              })}
              <text
                x={padX + groupWidth * groupIndex + groupWidth / 2}
                y={height - 8}
                textAnchor="middle"
                className="chart-axis-label"
              >
                {group.label.length > 11 ? `${group.label.slice(0, 10)}…` : group.label}
              </text>
            </g>
          );
        })}
      </svg>
      <ChartLegend items={series.map((item) => ({ label: item.label, tone: item.tone, color: item.color }))} />
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* Area / line                                                                */
/* -------------------------------------------------------------------------- */

function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    const controlX = (current.x + next.x) / 2;
    path += ` C ${controlX} ${current.y}, ${controlX} ${next.y}, ${next.x} ${next.y}`;
  }
  return path;
}

export function AreaChart({
  points,
  height = 190,
  tone = "violet",
  unit = "",
  id = "area",
  ariaLabel,
}: {
  points: { label: string; value: number }[];
  height?: number;
  tone?: ChartTone;
  unit?: string;
  id?: string;
  ariaLabel?: string;
}) {
  const width = 360;
  const padTop = 20;
  const padBottom = 28;
  const padX = 12;
  const plotHeight = height - padTop - padBottom;
  const maxValue = Math.max(1, ...points.map((point) => point.value));
  const step = points.length > 1 ? (width - padX * 2) / (points.length - 1) : 0;
  const color = CHART_COLORS[tone];
  const gradientId = `area-${id}-${tone}`.replace(/[^a-zA-Z0-9-_]/g, "");

  const coords = points.map((point, index) => ({
    x: padX + step * index,
    y: padTop + plotHeight - (point.value / maxValue) * plotHeight,
  }));
  const line = smoothPath(coords);
  const area =
    coords.length > 0
      ? `${line} L ${coords[coords.length - 1].x} ${padTop + plotHeight} L ${coords[0].x} ${
          padTop + plotHeight
        } Z`
      : "";

  return (
    <figure className="chart-figure">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label={ariaLabel ?? "Trend chart"}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.34" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((fraction) => {
          const y = padTop + plotHeight * fraction;
          return <line key={fraction} x1={padX} x2={width - padX} y1={y} y2={y} className="chart-grid-line" />;
        })}

        {area ? <path d={area} fill={`url(#${gradientId})`} /> : null}
        <path
          d={line}
          fill="none"
          stroke={color}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ animation: "fade 0.8s ease both" }}
        />

        {coords.map((coord, index) => (
          <g key={points[index].label}>
            <circle cx={coord.x} cy={coord.y} r={4.4} fill="#fff" stroke={color} strokeWidth={2.4}>
              <title>{`${points[index].label}: ${points[index].value}${unit}`}</title>
            </circle>
            <text x={coord.x} y={height - 8} textAnchor="middle" className="chart-axis-label">
              {points[index].label}
            </text>
          </g>
        ))}
      </svg>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* Sparkline                                                                  */
/* -------------------------------------------------------------------------- */

export function Sparkline({
  values,
  tone = "violet",
  width = 104,
  height = 34,
}: {
  values: number[];
  tone?: ChartTone;
  width?: number;
  height?: number;
}) {
  if (values.length === 0) return null;
  const max = Math.max(1, ...values);
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  const coords = values.map((value, index) => ({
    x: index * step,
    y: height - (value / max) * (height - 4) - 2,
  }));
  const color = CHART_COLORS[tone];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      aria-hidden="true"
      className="chart-svg"
      style={{ maxWidth: width }}
    >
      <path d={smoothPath(coords)} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" opacity={0.85} />
      <circle cx={coords[coords.length - 1].x} cy={coords[coords.length - 1].y} r={2.6} fill={color} />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Radar                                                                      */
/* -------------------------------------------------------------------------- */

export function RadarChart({
  axes,
  max = 5,
  size = 236,
  tone = "violet",
  ariaLabel,
}: {
  axes: { label: string; value: number }[];
  max?: number;
  size?: number;
  tone?: ChartTone;
  ariaLabel?: string;
}) {
  const center = size / 2;
  const radius = size / 2 - 34;
  const count = Math.max(3, axes.length);
  const color = CHART_COLORS[tone];

  const angleFor = (index: number) => (Math.PI * 2 * index) / count - Math.PI / 2;
  const point = (index: number, fraction: number) => {
    const angle = angleFor(index);
    return {
      x: center + Math.cos(angle) * radius * fraction,
      y: center + Math.sin(angle) * radius * fraction,
    };
  };

  const rings = [0.25, 0.5, 0.75, 1];
  const polygon = (fraction: number) =>
    axes
      .map((_, index) => {
        const { x, y } = point(index, fraction);
        return `${x},${y}`;
      })
      .join(" ");

  const valuePolygon = axes
    .map((axis, index) => {
      const fraction = Math.max(0, Math.min(1, axis.value / max));
      const { x, y } = point(index, fraction);
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <figure className="chart-figure" style={{ alignItems: "center" }}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="chart-svg"
        role="img"
        aria-label={ariaLabel ?? "Radar chart"}
        style={{ maxWidth: size }}
      >
        {rings.map((ring) => (
          <polygon key={ring} points={polygon(ring)} fill="none" stroke="rgba(35,24,80,0.09)" strokeWidth={1} />
        ))}
        {axes.map((axis, index) => {
          const end = point(index, 1);
          return (
            <line
              key={axis.label}
              x1={center}
              y1={center}
              x2={end.x}
              y2={end.y}
              stroke="rgba(35,24,80,0.08)"
              strokeWidth={1}
            />
          );
        })}
        <polygon points={valuePolygon} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={2.2} strokeLinejoin="round" />
        {axes.map((axis, index) => {
          const fraction = Math.max(0, Math.min(1, axis.value / max));
          const { x, y } = point(index, fraction);
          return <circle key={axis.label} cx={x} cy={y} r={3.4} fill="#fff" stroke={color} strokeWidth={2} />;
        })}
        {axes.map((axis, index) => {
          const labelPoint = point(index, 1.2);
          const anchor = Math.abs(labelPoint.x - center) < 8 ? "middle" : labelPoint.x > center ? "start" : "end";
          return (
            <text
              key={axis.label}
              x={labelPoint.x}
              y={labelPoint.y + 3}
              textAnchor={anchor}
              className="chart-axis-label"
            >
              {axis.label}
            </text>
          );
        })}
      </svg>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* Stacked single bar                                                         */
/* -------------------------------------------------------------------------- */

export function StackedBar({
  segments,
  height = 12,
  ariaLabel,
}: {
  segments: DonutSegment[];
  height?: number;
  ariaLabel?: string;
}) {
  const total = segments.reduce((sum, segment) => sum + Math.max(0, segment.value), 0);
  return (
    <div
      role="img"
      aria-label={ariaLabel ?? "Stacked bar"}
      style={{
        display: "flex",
        gap: 3,
        height,
        borderRadius: 999,
        overflow: "hidden",
        background: "rgba(35,24,80,0.06)",
      }}
    >
      {total === 0 ? null : (
        segments
          .filter((segment) => segment.value > 0)
          .map((segment, index) => (
            <span
              key={segment.label}
              title={`${segment.label}: ${segment.value}`}
              style={{
                flex: `${segment.value} 0 0`,
                background: segment.color ?? toneColor(segment.tone, index),
                animation: "fade 0.6s ease both",
              }}
            />
          ))
      )}
    </div>
  );
}
