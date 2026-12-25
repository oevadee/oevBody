'use client';

import { dayKey, isDayKey } from '@oevbody/core/date';
import { defaultMeal, isMeal, MEAL_LABELS, MEALS, type Meal } from '@oevbody/core/diet/meals';
import { macrosForAmount, sumMacros } from '@oevbody/core/food/macros';
import { draftMacros, draftsToLog, parsePhotoEstimate, toDrafts, type PhotoItemDraft } from '@oevbody/core/photo/estimate';
import { Button, Card, Loading, Page, Rows, Segmented, TextField } from 'oev-design-system/web';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { callFunction } from '../account/client';
import { useData } from '../data/DataProvider';
import { useRouter } from '../ui/router';
import { Icon } from '../ui/icons';
import { MacroRow } from '../ui/Macros';
import { toJpegBase64 } from '../ui/photo';

/** Choose a photo of a meal, let Claude estimate it, then check the amounts and log it. */
export function PhotoScreen() {
  const { logFoods } = useData();
  const { query, navigate } = useRouter();
  const askedMeal = query.get('meal');
  const askedDate = query.get('date');
  const date = isDayKey(askedDate) ? askedDate : dayKey();
  const back = date === dayKey() ? '/' : `/?date=${date}`;
  const [meal, setMeal] = useState<Meal>(isMeal(askedMeal) ? askedMeal : defaultMeal());
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const [drafts, setDrafts] = useState<PhotoItemDraft[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const change = (index: number, set: Partial<PhotoItemDraft>) => setDrafts((now) => now.map((d, i) => (i === index ? { ...d, ...set } : d)));

  const estimate = async (photo: File) => {
    setFile(photo);
    setDrafts([]);
    setSaid('');
    setError(null);
    setBusy(true);
    try {
      const parsed = parsePhotoEstimate(await callFunction('food-photo', { imageBase64: await toJpegBase64(photo), note }));
      if (!parsed.ok) throw new Error(parsed.error);
      setDrafts(toDrafts(parsed.value));
      setSaid(parsed.value.note || (parsed.value.items.length ? '' : 'There is no food in this photo.'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That did not work. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const log = (event: FormEvent) => {
    event.preventDefault();
    const result = draftsToLog(drafts);
    if (!result.ok) return setError(result.error);
    logFoods(result.value.map(({ name, amount, unit, per100 }) => ({ date, meal, foodKey: null, name, grams: amount, unit, ...macrosForAmount(per100, amount) })));
    navigate(back);
  };
  const included = drafts.filter((d) => d.include);

  return (
    <Page title="Log from a photo" back={{ href: back, label: 'Today' }}>
      <Card>
        <Segmented label="Meal" options={MEALS.map((value) => ({ value, label: MEAL_LABELS[value] }))} value={meal} onChange={setMeal} />
        <TextField label="Note, if it helps" placeholder="Such as fried in butter, 2 eggs" maxLength={300} value={note} onChangeText={setNote} />
        <input
          ref={input} type="file" accept="image/*" hidden aria-label="Photo of the meal"
          onChange={(event) => {
            const [photo] = event.target.files ?? [];
            event.target.value = ''; // So that the same photo can be chosen again.
            if (photo) void estimate(photo);
          }}
        />
        <div className="row">
          <Button
            variant={drafts.length || error ? 'secondary' : 'primary'} icon={<Icon name="camera" size={18} />} disabled={isBusy}
            label={file ? 'Choose another photo' : 'Choose a photo'} onPress={() => input.current?.click()}
          />
          {file && !isBusy ? <Button variant={error && !drafts.length ? 'primary' : 'secondary'} label="Estimate again" onPress={() => void estimate(file)} /> : null}
        </div>
        {file ? <Preview file={file} /> : null}
      </Card>
      {isBusy ? <Loading label="Looking at your plate" /> : null}
      {said ? <p className="oev-muted words">{said}</p> : null}
      {drafts.length ? (
        <Card title="Check the amounts">
          <form className="stack" onSubmit={log} noValidate>
            <Rows>
              {drafts.map((d, i) => {
                const macros = draftMacros(d);
                return (
                  <div key={i} className={d.include ? 'edit-row' : 'edit-row off'}>
                    <div className="row">
                      <label className="check"><input type="checkbox" aria-label={`Log ${d.name}`} checked={d.include} onChange={() => change(i, { include: !d.include })} /></label>
                      <TextField className="grow" aria-label="Name of the food" value={d.name} onChangeText={(name) => change(i, { name })} />
                    </div>
                    <div className="row">
                      <TextField className="amount" aria-label={`Amount of ${d.name}`} inputMode="decimal" value={d.amount} onChangeText={(amount) => change(i, { amount })} />
                      <span>{d.unit}</span>
                      <span className="oev-note">{macros.kcal} kcal · P {macros.proteinG} · C {macros.carbsG} · F {macros.fatG}</span>
                    </div>
                  </div>
                );
              })}
            </Rows>
            <MacroRow macros={sumMacros(included.map(draftMacros))} />
            <p className="oev-note">These are estimates. Check the amounts before logging.</p>
            <Button type="submit" disabled={included.length === 0} label={`Log ${included.length} ${included.length === 1 ? 'food' : 'foods'}`} />
          </form>
        </Card>
      ) : null}
      {error ? <p role="alert" className="oev-error">{error}</p> : null}
    </Page>
  );
}

function Preview({ file }: { file: File }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <img ref={image} className="photo" alt="Your meal" />;
}
