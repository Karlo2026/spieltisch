interface BarChartProps {
  readonly bins: readonly { readonly from: number; readonly games: number }[];
}

const WIDTH = 320;
const HEIGHT = 110;
const LABEL = 16;

/** Verteilung der Endsumme als schlichte Balken in Tintenblau. */
export function BarChart({ bins }: BarChartProps) {
  const most = Math.max(1, ...bins.map((b) => b.games));
  const slot = WIDTH / Math.max(1, bins.length);
  return (
    <svg
      className="bars"
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT + LABEL)}`}
      role="img"
      aria-label="Verteilung der Endsumme in Zehnerschritten"
    >
      {bins.map((bin, i) => {
        const height = (bin.games / most) * HEIGHT;
        return (
          <g key={bin.from}>
            <rect
              x={i * slot + slot * 0.12}
              y={HEIGHT - height}
              width={slot * 0.76}
              height={height}
            />
            {i % Math.ceil(bins.length / 9) === 0 ? (
              <text x={i * slot + slot / 2} y={HEIGHT + 12} textAnchor="middle">
                {bin.from}
              </text>
            ) : null}
          </g>
        );
      })}
      <line x1="0" y1={HEIGHT} x2={WIDTH} y2={HEIGHT} />
    </svg>
  );
}
