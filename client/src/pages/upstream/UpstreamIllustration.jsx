const dots = Array.from({ length: 420 }, (_, i) => {
  const col = i % 42;
  const row = Math.floor(i / 42);
  return [6 + col * 14, 28 + row * 7 + 15 * Math.sin(col / 6 + row / 5), .37 * Math.sin(Math.PI * col / 41) * (1 - row / 12)];
});

export function UpstreamWave({ className }) {
  return <svg className={className} viewBox="0 0 600 125" preserveAspectRatio="none" aria-hidden="true">
    {dots.map(([x, y, opacity], i) => <circle key={i} cx={x} cy={y} r=".9" fill="currentColor" opacity={opacity} />)}
  </svg>;
}

export default function UpstreamIllustration() {
  return <svg className="up-illustration" viewBox="0 0 440 225" aria-hidden="true">
    <path d="m82 100 84 44m-60 26 47-24m204-29-84 43m60 14-60-28" fill="none" stroke="currentColor" strokeOpacity=".48" />
    {[90, 48, 6].map((y) => <g key={y} transform={`translate(0 ${y})`} stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round">
      <path d="M149 60v24q0 5 6 8l58 28q7 4 14 0l59-28q5-3 5-8V60" fill="#0a2019" />
      <path d="m154 52 59-28q7-4 14 0l59 28q10 5 0 10l-59 29q-7 4-14 0l-59-29q-10-5 0-10Z" fill="#10352a" />
      <path d="M220 95v24" opacity=".25" />
      {[0, 1, 2].map((i) => <circle key={i} cx={159 + i * 7} cy={76 + i * 3.5} r="1.2" fill="currentColor" stroke="none" />)}
      <path d="m241 101 23-11" strokeWidth="2" strokeDasharray="2 4" opacity=".65" />
    </g>)}
    <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="m196 64 20 8q9 4 17 0l9-4q8-4 0-9l-4-2q3-7-5-10-10-4-18 1-11-4-18 1-8 5-1 15Z" stroke="#b1f6e3" />
      <rect x="35" y="77" width="51" height="45" rx="9" fill="#0d251e" />
      <path d="m55 93-7 6 7 6m11-12 7 6-7 6m-3-15-5 18" stroke="#b1f6e3" />
      <rect x="354" y="96" width="51" height="45" rx="9" fill="#0d251e" />
      <rect x="371" y="114" width="17" height="14" rx="2" stroke="#b1f6e3" />
      <path d="M374 114v-5a5.5 5.5 0 0 1 11 0v5m-5.5 5v4" stroke="#b1f6e3" />
    </g>
  </svg>;
}
