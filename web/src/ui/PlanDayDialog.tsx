import { Button, ConfirmDialog, IconButton, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { EMPTY_EXERCISE, exerciseToForm, parsePlanDay, weekdayName, type ExerciseForm } from '@/features/training/plan';

import { useData } from '../data/DataProvider';

import { Dialog } from './Dialog';
import { Icon } from './icons';

const NUMBERS = [
  { key: 'sets', label: 'Sets', inputMode: 'numeric' },
  { key: 'reps', label: 'Reps', inputMode: 'numeric' },
  { key: 'weight', label: 'Weight, kg', inputMode: 'decimal' },
] as const;

/** One day of the weekly plan. */
export function PlanDayDialog({ weekday, onClose }: { weekday: number; onClose: () => void }) {
  const { plan, savePlanDay } = useData();
  const day = plan[weekday];
  const [saved] = useState<{ title: string; rows: ExerciseForm[] }>(() => ({
    title: day?.title ?? '', rows: day?.exercises.map(exerciseToForm) ?? [EMPTY_EXERCISE],
  }));
  const [title, setTitle] = useState(saved.title);
  const [rows, setRows] = useState(saved.rows);
  const [isAsking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const change = (index: number, set: Partial<ExerciseForm>) => setRows((now) => now.map((row, i) => (i === index ? { ...row, ...set } : row)));

  const save = (event: FormEvent) => {
    event.preventDefault();
    // A row that was added and never named is not an exercise.
    const parsed = parsePlanDay(title, rows.filter((row) => row.name.trim() || row.weight.trim()));
    if (!parsed.ok) return setError(parsed.error);
    savePlanDay(weekday, parsed.value);
    onClose();
  };
  return (
    <Dialog title={weekdayName(weekday)} isChanged={JSON.stringify({ title, rows }) !== JSON.stringify(saved)} onClose={onClose}>
      <form className="stack" onSubmit={save} noValidate>
        <TextField label="Name of the workout" placeholder="Such as Push or Legs" autoCapitalize="sentences" maxLength={200} value={title} onChangeText={setTitle} />
        <ol className="rows">
          {rows.map((row, i) => (
            <li key={i} className="edit-row">
              <div className="row">
                <TextField
                  className="grow" aria-label={`Exercise ${i + 1}`} placeholder={`Exercise ${i + 1}`} autoCapitalize="sentences" maxLength={200}
                  value={row.name} onChangeText={(name) => change(i, { name })}
                />
                <IconButton icon={<Icon name="close" />} label={`Remove ${row.name || `exercise ${i + 1}`}`} onPress={() => setRows((now) => now.filter((_, other) => other !== i))} />
              </div>
              <div className="thirds">
                {NUMBERS.map(({ key, label, inputMode }) => (
                  <TextField key={key} label={label} inputMode={inputMode} value={row[key]} onChangeText={(text) => change(i, { [key]: text })} />
                ))}
              </div>
            </li>
          ))}
        </ol>
        <div><Button variant="secondary" icon={<Icon name="plus" size={18} />} label="Add exercise" onPress={() => setRows((now) => [...now, EMPTY_EXERCISE])} /></div>
        <p className="oev-note">Leave the weight empty for bodyweight.</p>
        {error ? <p role="alert" className="oev-error">{error}</p> : null}
        <Button type="submit" label="Save day" />
        {day ? <Button variant="danger" label="Make it a rest day" onPress={() => setAsking(true)} /> : null}
      </form>
      <ConfirmDialog
        open={isAsking}
        title={`Make ${weekdayName(weekday)} a rest day?`}
        message="Its exercises leave your plan. Past workouts stay."
        confirmLabel="Make it a rest day"
        destructive
        onConfirm={() => {
          savePlanDay(weekday, null);
          onClose();
        }}
        onCancel={() => setAsking(false)}
      />
    </Dialog>
  );
}
