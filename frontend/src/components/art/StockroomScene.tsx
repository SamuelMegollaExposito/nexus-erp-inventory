import { ProductShape } from './ProductArt';

interface Placement {
  category: string;
  x: number;
  /** Shelf surface the object stands on. */
  y: number;
  scale: number;
}

const SHELVES = [290, 590, 890];

const PLACEMENTS: Placement[] = [
  { category: 'Audio', x: 96, y: 290, scale: 1.7 },
  { category: 'Monitors', x: 330, y: 290, scale: 2.5 },
  { category: 'Smartphones', x: 660, y: 290, scale: 1.7 },
  { category: 'Components', x: 92, y: 590, scale: 2.4 },
  { category: 'Carton', x: 400, y: 590, scale: 1.8 },
  { category: 'Networking', x: 610, y: 590, scale: 2 },
  { category: 'Laptops', x: 96, y: 890, scale: 2.5 },
  { category: 'Storage', x: 430, y: 890, scale: 1.8 },
  { category: 'Peripherals', x: 622, y: 890, scale: 1.7 },
];

/** Sign-in illustration: a stockroom rack holding one item of each category. */
export function StockroomScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="40 40 860 960"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
    >
      <path fill="#f3aebb" d="M-800-800h2600v2600H-800z" />
      {/* Light falling across the back wall. */}
      <path fill="#f8c9d2" d="M-800-800H620L-60 960H-800z" />
      <path fill="#d9667f" d="M-800 960h2600v900H-800z" />
      <path fill="#b94d66" d="M40 960h830l60 40H100z" />

      {SHELVES.map((y) => (
        <path key={y} fill="#e58a9c" d={`M70 ${y + 26}h780v26H96z`} />
      ))}
      {PLACEMENTS.map(({ category, x, y, scale }) => (
        <g key={category} transform={`translate(${x} ${y - 88 * scale}) scale(${scale})`}>
          <ProductShape category={category} />
        </g>
      ))}
      {SHELVES.map((y) => (
        <g key={y}>
          <path fill="#12423a" d={`M50 ${y}h820v26H50z`} />
          <path fill="#2f8f79" d={`M50 ${y}h820v6H50z`} />
          <path fill="#ffffff" d={`M200 ${y + 9}h70v13h-70zM640 ${y + 9}h70v13h-70z`} />
        </g>
      ))}
      <path fill="#0b2e28" d="M50-800h26v1780H50zM844-800h26v1780h-26z" />
      <path fill="#2f8f79" d="M50-800h6v1780h-6zM844-800h6v1780h-6z" />
    </svg>
  );
}
