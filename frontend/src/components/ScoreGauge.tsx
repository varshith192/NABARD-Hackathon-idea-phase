export default function ScoreGauge({
  value,
  color,
  trackColor = "#12261F14",
  label,
}: {
  value: number;
  color: string;
  trackColor?: string;
  label?: string;
}) {
  const r = 58;
  const cx = 70;
  const cy = 68;
  const halfCircumference = Math.PI * r;
  const pct = Math.max(0, Math.min(1, value / 100));
  const dash = halfCircumference * pct;

  return (
    <div className="relative flex flex-col items-center">
      <svg viewBox="0 0 140 80" className="w-40 h-24">
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          stroke={trackColor}
          strokeWidth={11}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          stroke={color}
          strokeWidth={11}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${halfCircumference}`}
        />
      </svg>
      <div className="absolute top-9 flex flex-col items-center">
        <span className="text-3xl font-bold text-ink tabular-nums">{Math.round(value)}</span>
        {label && <span className="text-[10px] font-medium text-ink/45 -mt-0.5">{label}</span>}
      </div>
    </div>
  );
}
