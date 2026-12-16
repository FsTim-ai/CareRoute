import heartUrl from '../assets/heart-hologram.webp';

/** Holographic anatomical heart for the hero. Decorative only, so the whole figure is hidden from assistive technology.
 *
 *  The heart is a rendered image (src/assets/heart-hologram.webp: generated for this project, black background
 *  converted to an alpha channel so it sits on either theme). The data sphere, orbit rings, node network, scan sweep
 *  and anatomical callouts are SVG/CSS and take their colours from --hv-* variables. Motion lives in motion.css and
 *  stops under prefers-reduced-motion. */

const NODES: [number, number][] = [
  [58, 128], [112, 58], [214, 30], [318, 52], [414, 110], [440, 214], [418, 318], [352, 406], [244, 446], [136, 422], [66, 340], [38, 236],
];
const LINKS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 0], [1, 3], [4, 6], [8, 10], [11, 5],
];
const PARTICLES: [number, number, number][] = [
  [92, 190, 2], [388, 160, 1.6], [150, 392, 1.5], [338, 372, 2.2], [262, 70, 1.6], [62, 292, 1.5], [418, 270, 1.8],
];

/** Callout anchors in percent of the figure box, measured against the rendered heart. */
const TAGS = [
  { label: 'Lengkung aorta', x: 52, y: 25, side: 'right' },
  { label: 'Serambi kanan', x: 31, y: 45, side: 'left' },
  { label: 'Bilik kiri', x: 66, y: 68, side: 'right' },
] as const;

export function HeartVisualization() {
  return (
    <div className="hv" aria-hidden="true">
      <svg className="hv-back" viewBox="0 0 480 480" focusable="false">
        <defs>
          <radialGradient id="hv-halo" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" style={{ stopColor: 'var(--hv-a)', stopOpacity: 0.3 }} />
            <stop offset="0.5" style={{ stopColor: 'var(--hv-b)', stopOpacity: 0.14 }} />
            <stop offset="1" style={{ stopColor: 'var(--hv-b)', stopOpacity: 0 }} />
          </radialGradient>
        </defs>
        <circle className="hv-halo" cx="240" cy="240" r="236" fill="url(#hv-halo)" />

        <g className="hv-wire hv-sphere">
          <circle cx="240" cy="240" r="206" />
          <ellipse cx="240" cy="240" rx="150" ry="206" />
          <ellipse cx="240" cy="240" rx="82" ry="206" />
          <ellipse cx="240" cy="240" rx="206" ry="58" />
          <ellipse cx="240" cy="150" rx="150" ry="36" />
          <ellipse cx="240" cy="330" rx="150" ry="36" />
        </g>
        <ellipse className="hv-ring" cx="240" cy="240" rx="230" ry="64" transform="rotate(-22 240 240)" />
        <ellipse className="hv-ring hv-ring-b" cx="240" cy="240" rx="216" ry="52" transform="rotate(28 240 240)" />

        <g className="hv-net">
          {LINKS.map(([a, b]) => (
            <line key={`${a}-${b}`} className="hv-link" x1={NODES[a][0]} y1={NODES[a][1]} x2={NODES[b][0]} y2={NODES[b][1]} />
          ))}
          {NODES.map(([x, y], i) => (
            <circle key={i} className="hv-node" cx={x} cy={y} r={i % 3 === 0 ? 4 : 2.8} style={{ animationDelay: `${(i % 6) * 0.45}s` }} />
          ))}
          {PARTICLES.map(([x, y, r], i) => (
            <circle key={i} className="hv-particle" cx={x} cy={y} r={r} style={{ animationDelay: `${i * 0.8}s` }} />
          ))}
        </g>

        {/* tiny interface marks: a cross and a pulse trace */}
        <path className="hv-glyph" d="M398 76v14M391 83h14" />
        <path className="hv-glyph" d="M44 402h14l5-8 7 15 6-11 4 4h14" />
      </svg>

      <div className="hv-figure">
        <div className="hv-glow" />
        <img className="hv-img" src={heartUrl} alt="" width={640} height={796} decoding="async" fetchPriority="high" draggable={false} />
        <div className="hv-scan" style={{ maskImage: `url(${heartUrl})`, WebkitMaskImage: `url(${heartUrl})` }} />
        {TAGS.map((t) => (
          <span key={t.label} className={`hv-tag hv-tag-${t.side}`} style={{ left: `${t.x}%`, top: `${t.y}%` }}>
            <i />{t.label}
          </span>
        ))}
      </div>
    </div>
  );
}
