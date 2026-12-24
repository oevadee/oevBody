import { Button, IconButton } from 'oev-design-system/web';
import { useState } from 'react';

import { groupByMeal, MEAL_LABELS, mealSummary, MEALS, type Meal } from '@/features/diet/meals';
import { sumMacros } from '@/features/food/macros';
import { progressAgainst } from '@/features/targets/targets';
import { addDays, dayKey, dayLabel, isDayKey, parseDayKey } from '@/lib/date';

import { useData } from '../data/DataProvider';
import type { Entry } from '../data/types';
import { useRouter } from '../router';
import { Dialog } from '../ui/Dialog';
import { Icon, type IconName } from '../ui/icons';
import { Bar, Ring } from '../ui/Macros';
import { TargetsDialog } from '../ui/TargetsDialog';

const DATE = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const ICONS: Record<Meal, IconName> = { breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner', snack: 'snack' };

export function TodayPage() {
  const { entries } = useData();
  const { query, navigate } = useRouter();
  const [open, setOpen] = useState<Meal | null>(null);
  const today = dayKey();
  const asked = query.get('date');
  const date = isDayKey(asked) ? asked : today;
  const goTo = (day: string) => navigate(day === today ? '/' : `/?date=${day}`);
  const items = entries.filter((e) => e.date === date);

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="title">{dayLabel(date, today)}</h1>
          <p className="oev-muted">{DATE.format(parseDayKey(date))}</p>
        </div>
        <div className="row">
          {date === today ? null : <Button variant="quiet" label="Today" aria-label="Back to today" onPress={() => goTo(today)} />}
          <IconButton icon={<Icon name="left" />} label="Previous day" onPress={() => goTo(addDays(date, -1))} />
          <IconButton icon={<Icon name="right" />} label="Next day" onPress={() => goTo(addDays(date, 1))} />
        </div>
      </div>
      <DayTotals items={items} date={date} />
      <div className="tiles">
        {groupByMeal(items).map(({ meal, entries: list }) => <MealTile key={meal} meal={meal} items={list} onOpen={() => setOpen(meal)} />)}
      </div>
      {open ? <MealDialog meal={open} date={date} items={items.filter((e) => e.meal === open)} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

const MACROS = [
  { key: 'proteinG', label: 'Protein' },
  { key: 'carbsG', label: 'Carbs' },
  { key: 'fatG', label: 'Fat' },
] as const;

function DayTotals({ items, date }: { items: Entry[]; date: string }) {
  const target = useData().targetOn(date);
  const [isEditing, setEditing] = useState(false);
  const totals = sumMacros(items);
  const progress = target ? progressAgainst(totals, target) : null;
  const kcal = progress?.find((p) => p.key === 'kcal');
  const over = !!kcal && kcal.remaining < 0;
  return (
    <section className="oev-card totals" aria-label="Calories and macros">
      <Ring
        ratio={kcal?.ratio ?? 0}
        over={over}
        value={fmt(kcal ? Math.abs(kcal.remaining) : totals.kcal)}
        label={!kcal ? 'kcal eaten' : over ? 'kcal over' : 'kcal left'}
      />
      <div className="totals-side">
        <div className="row between">
          <span className="oev-muted">{kcal ? <><strong>{fmt(kcal.eaten)}</strong> of {fmt(kcal.target)} kcal</> : 'No daily targets yet'}</span>
          <Button small variant={target ? 'secondary' : 'soft'} label={target ? 'Edit targets' : 'Set daily targets'} onPress={() => setEditing(true)} />
        </div>
        {MACROS.map(({ key, label }) => {
          const p = progress?.find((x) => x.key === key);
          const isOver = !!p && p.remaining < 0;
          return (
            <div key={key} className="macro">
              <div className="row between">
                <strong>{label}</strong>
                <span className={isOver ? 'oev-error' : 'oev-note'}>{p ? `${fmt(p.eaten)} / ${fmt(p.target)} g` : `${fmt(totals[key])} g`}</span>
              </div>
              <Bar ratio={p?.ratio ?? 0} over={isOver} />
            </div>
          );
        })}
      </div>
      {isEditing ? <TargetsDialog onClose={() => setEditing(false)} /> : null}
    </section>
  );
}

function MealTile({ meal, items, onOpen }: { meal: Meal; items: Entry[]; onOpen: () => void }) {
  const { count, names } = mealSummary(items);
  return (
    <button type="button" className="oev-card tile" onClick={onOpen}>
      <span className="row between">
        <span className="oev-card-icon"><Icon name={ICONS[meal]} /></span>
        <span className="oev-note">{count}</span>
      </span>
      <span className="tile-name">{MEAL_LABELS[meal]}</span>
      <span className="tile-value">{items.length ? `${fmt(sumMacros(items).kcal)} kcal` : '—'}</span>
      <span className="oev-note one-line">{names}</span>
    </button>
  );
}

/** What is in a meal. Opened from its tile, as on the iPhone. */
function MealDialog({ meal, date, items, onClose }: { meal: Meal; date: string; items: Entry[]; onClose: () => void }) {
  const { navigate } = useRouter();
  const [chosen, setChosen] = useState<string | null>(null);
  const totals = sumMacros(items);
  return (
    <Dialog title={MEAL_LABELS[meal]} onClose={onClose}>
      <p className="oev-muted">{fmt(totals.kcal)} kcal · P {totals.proteinG} · C {totals.carbsG} · F {totals.fatG}</p>
      <div className="row">
        <Button icon={<Icon name="search" size={18} />} label="Search food" onPress={() => navigate(`/foods?meal=${meal}&date=${date}`)} />
        <Button variant="secondary" icon={<Icon name="camera" size={18} />} label="From a photo" onPress={() => navigate(`/photo?meal=${meal}&date=${date}`)} />
      </div>
      {items.length === 0 ? <p className="oev-muted">Nothing here yet. Search for a food or a recipe to add it.</p> : (
        <ul className="rows">
          {items.map((entry) => (
            <li key={entry.id}>
              <button type="button" className="item" aria-expanded={chosen === entry.id} onClick={() => setChosen(chosen === entry.id ? null : entry.id)}>
                <span className="grow">
                  {entry.name}
                  <span className="oev-note">{entry.grams} {entry.unit} · P {entry.proteinG} · C {entry.carbsG} · F {entry.fatG}</span>
                </span>
                <strong>{fmt(entry.kcal)}</strong>
              </button>
              {chosen === entry.id ? <EntryActions entry={entry} /> : null}
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

function EntryActions({ entry }: { entry: Entry }) {
  const { moveEntry, deleteEntry } = useData();
  return (
    <div className="row item-actions">
      {MEALS.filter((m) => m !== entry.meal).map((m) => (
        <Button key={m} small variant="secondary" label={`Move to ${MEAL_LABELS[m].toLowerCase()}`} onPress={() => moveEntry(entry.id, m)} />
      ))}
      <Button small variant="danger" label="Delete" onPress={() => deleteEntry(entry.id)} />
    </div>
  );
}
