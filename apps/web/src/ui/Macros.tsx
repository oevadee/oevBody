import type { Macros } from '@oevbody/core/food/macros';

const number = (n: number) => n.toLocaleString('en-US');

/** kcal, protein, carbs and fat in one row. */
export function MacroRow({ macros }: { macros: Macros }) {
  const cells = [
    ['kcal', number(macros.kcal)],
    ['Protein', `${number(macros.proteinG)} g`],
    ['Carbs', `${number(macros.carbsG)} g`],
    ['Fat', `${number(macros.fatG)} g`],
  ];
  return (
    <dl className="macro-row">
      {cells.map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  );
}

export function Bar({ ratio, over }: { ratio: number; over: boolean }) {
  return (
    <span className="track">
      <span className={over ? 'fill over' : 'fill'} style={{ width: `${Math.min(ratio, 1) * 100}%` }} />
    </span>
  );
}

const R = 56;
const LENGTH = 2 * Math.PI * R;

/** The kcal ring of Today. */
export function Ring({ ratio, over, value, label }: { ratio: number; over: boolean; value: string; label: string }) {
  return (
    <div className="ring">
      <svg viewBox="0 0 128 128" aria-hidden="true">
        <circle cx="64" cy="64" r={R} />
        {ratio > 0 ? (
          <circle className={over ? 'ring-fill over' : 'ring-fill'} cx="64" cy="64" r={R} strokeDasharray={`${Math.min(ratio, 1) * LENGTH} ${LENGTH}`} />
        ) : null}
      </svg>
      <div className="ring-words">
        <strong>{value}</strong>
        <span className={over ? 'oev-error' : 'oev-note'}>{label}</span>
      </div>
    </div>
  );
}
