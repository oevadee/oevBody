import { dayKey } from '@oevbody/core/date';
import { kcalFromMacros, parseTargetForm, targetToForm, type MacroKey } from '@oevbody/core/targets/targets';
import { Button, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { useData } from '../data/DataProvider';

import { Dialog } from './Dialog';

const FIELDS: { key: MacroKey; label: string }[] = [
  { key: 'kcal', label: 'Calories, kcal' },
  { key: 'proteinG', label: 'Protein, g' },
  { key: 'carbsG', label: 'Carbs, g' },
  { key: 'fatG', label: 'Fat, g' },
];

export function TargetsDialog({ onClose }: { onClose: () => void }) {
  const { targetOn, saveTarget } = useData();
  const today = dayKey();
  const target = targetOn(today);
  const [saved] = useState(() => targetToForm(target ?? undefined));
  const [form, setForm] = useState(saved);
  const [isTried, setTried] = useState(false);
  const parsed = parseTargetForm(form);

  const save = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!parsed.ok) return;
    saveTarget(parsed.value, today);
    onClose();
  };
  return (
    <Dialog title="Daily targets" isChanged={FIELDS.some(({ key }) => form[key] !== saved[key])} onClose={onClose}>
      <form className="stack" onSubmit={save} noValidate>
        <div className="fields">
          {FIELDS.map(({ key, label }) => (
            <TextField
              key={key} label={label} inputMode="decimal" value={form[key]}
              error={isTried && !parsed.ok ? parsed.errors[key] : null}
              onChangeText={(text) => setForm((now) => ({ ...now, [key]: text }))}
            />
          ))}
        </div>
        {parsed.ok ? <p className="oev-note">Protein, carbs and fat add up to about {kcalFromMacros(parsed.value)} kcal.</p> : null}
        <p className="oev-note">New targets apply from today. Earlier days keep the targets they had.</p>
        <Button type="submit" label="Save targets" />
      </form>
    </Dialog>
  );
}
