import type { ReactNode } from 'react';

/** Flat tones shared by every drawing, matching the Tailwind palette. */
const TONE = {
  pine: '#12423a',
  dark: '#0b2e28',
  mid: '#2f8f79',
  light: '#bfe0d6',
  rose: '#d9667f',
  ochre: '#e0a526',
  white: '#ffffff',
} as const;

const KEY_ROWS = [0, 1, 2];
const KEY_COLUMNS = [0, 1, 2, 3, 4, 5, 6];

const Carton = (
  <>
    <path fill={TONE.ochre} d="M20 30h80v58H20z" />
    <path fill="#c48a14" d="M78 30h22v58H78z" />
    <path fill={TONE.white} d="M52 30h12v20H52z" />
    <path fill={TONE.pine} d="M28 68h20v4H28zM28 76h13v4H28z" />
  </>
);

/**
 * Original drawings, one per catalog category. Each fills a 120x90 box and
 * stands on its bottom edge so it can be placed on a shelf.
 */
const DRAWINGS: Record<string, ReactNode> = {
  Laptops: (
    <>
      <path fill={TONE.pine} d="M20 16h80v58H20z" />
      <path fill={TONE.mid} d="M25 21h70v48H25z" />
      <path fill={TONE.light} d="M25 21h34L39 69H25z" />
      <path fill={TONE.dark} d="M8 74h104l6 14H2z" />
      <path fill={TONE.mid} d="M22 77h76l2 5H20z" />
      <path fill={TONE.light} d="M50 84h20v2H50z" />
    </>
  ),
  Smartphones: (
    <>
      <path fill={TONE.mid} d="M66 12h34v76H66z" />
      <path fill={TONE.dark} d="M71 17h15v22H71z" />
      <circle cx="78.5" cy="22.5" r="3.5" fill={TONE.light} />
      <circle cx="78.5" cy="32.5" r="3.5" fill={TONE.light} />
      <path fill={TONE.dark} d="M24 4h40v84H24z" />
      <path fill={TONE.rose} d="M28 9h32v72H28z" />
      <path fill={TONE.white} d="M33 20h18v5H33zM33 29h11v4H33z" />
      <path fill={TONE.pine} d="M28 58l32-16v39H28z" />
    </>
  ),
  Monitors: (
    <>
      <path fill={TONE.dark} d="M4 6h112v64H4z" />
      <path fill={TONE.mid} d="M8 10h104v54H8z" />
      <path fill={TONE.light} d="M8 64V46l26-16 24 14 30-24 24 12v32z" />
      <path fill={TONE.ochre} d="M84 15h12v12H84z" />
      <path fill={TONE.pine} d="M52 70h16v12H52z" />
      <path fill={TONE.dark} d="M34 82h52v6H34z" />
    </>
  ),
  Peripherals: (
    <>
      <path fill={TONE.dark} d="M2 50h82v38H2z" />
      {KEY_ROWS.map((row) =>
        KEY_COLUMNS.map((column) => (
          <path
            key={`${row}-${column}`}
            fill={row === 1 && column === 6 ? TONE.rose : TONE.light}
            d={`M${7 + column * 10.6} ${55 + row * 10}h8v7h-8z`}
          />
        )),
      )}
      <path fill={TONE.mid} d="M90 88V64c0-9 5-14 13-14s13 5 13 14v24z" />
      <path fill={TONE.dark} d="M101 50h4v18h-4z" />
      <path fill="none" stroke={TONE.pine} strokeWidth="3" d="M103 50c0-22-30-8-34-30" />
    </>
  ),
  Networking: (
    <>
      <path fill={TONE.pine} d="M18 10h6v50h-6zM57 2h6v58h-6zM96 10h6v50h-6z" />
      <path fill={TONE.dark} d="M6 58h108v26H6z" />
      <path fill={TONE.mid} d="M6 58h108v7H6z" />
      <path fill={TONE.light} d="M14 71h8v6h-8zM27 71h8v6h-8zM40 71h8v6h-8z" />
      <path fill={TONE.ochre} d="M53 71h8v6h-8z" />
      <path fill={TONE.rose} d="M98 71h8v6h-8z" />
      <path fill={TONE.pine} d="M14 84h14v4H14zM92 84h14v4H92z" />
    </>
  ),
  Storage: (
    <>
      <path fill={TONE.mid} d="M10 24h58v64H10z" />
      <path fill={TONE.pine} d="M58 24h10v64H58z" />
      <path fill={TONE.white} d="M17 32h33v22H17z" />
      <path fill={TONE.rose} d="M17 32h33v6H17z" />
      <path fill={TONE.dark} d="M21 43h20v3H21zM21 48h13v3H21z" />
      <path fill={TONE.dark} d="M78 6h28v82H78z" />
      <path fill={TONE.light} d="M83 14h18v18H83zM83 37h18v18H83z" />
      <path fill={TONE.ochre} d="M81 80h4v8h-4zM88 80h4v8h-4zM95 80h4v8h-4z" />
    </>
  ),
  Audio: (
    <>
      <path fill="none" stroke={TONE.dark} strokeWidth="9" d="M26 60V46a34 34 0 0 1 68 0v14" />
      <path fill="none" stroke={TONE.mid} strokeWidth="3" d="M26 60V46a34 34 0 0 1 68 0v14" />
      <path fill={TONE.rose} d="M14 48h14v40H14zM92 48h14v40H92z" />
      <path fill={TONE.pine} d="M28 46h13v42H28zM79 46h13v42H79z" />
    </>
  ),
  Components: (
    <>
      <path fill={TONE.dark} d="M10 26h106v46H10z" />
      <path fill={TONE.mid} d="M10 26h106v5H10z" />
      <circle cx="39" cy="51" r="17" fill={TONE.light} />
      <circle cx="85" cy="51" r="17" fill={TONE.light} />
      {[39, 85].map((cx) => (
        <g key={cx} fill={TONE.pine}>
          {[0, 72, 144, 216, 288].map((angle) => (
            <path
              key={angle}
              d={`M${cx} 51l4-15c5 1 8 4 9 8z`}
              transform={`rotate(${angle} ${cx} 51)`}
            />
          ))}
          <circle cx={cx} cy="51" r="4.5" />
        </g>
      ))}
      <path fill={TONE.ochre} d="M30 72h52v8H30z" />
      <path fill={TONE.white} d="M40 72h2v8h-2zM50 72h2v8h-2zM60 72h2v8h-2zM70 72h2v8h-2z" />
      <path fill={TONE.light} d="M2 18h8v70H2z" />
      <path fill={TONE.pine} d="M4 32h4v10H4zM4 48h4v10H4z" />
    </>
  ),
};

/** Category drawing as an SVG group, for composing larger scenes. */
export function ProductShape({ category }: { category: string }) {
  return <>{DRAWINGS[category] ?? Carton}</>;
}

/** Decorative drawing of a catalog category; unknown categories get a carton. */
export function ProductArt({ category, className }: { category: string; className?: string }) {
  return (
    <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
      <ProductShape category={category} />
    </svg>
  );
}
