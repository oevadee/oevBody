import { INTRO_STEPS, parseIntroAnswer, type CoachProfile } from '@oevbody/core/coach/coach';
import { Button, Chip, TextField } from 'oev-design-system/web';
import { useEffect, useRef, useState, type FormEvent } from 'react';


const MODES = { default: 'text', 'number-pad': 'numeric', 'decimal-pad': 'decimal' } as const;

/** The first talk with the coach, one question at a time. What it knew already is filled in. */
export function CoachIntro({ known, onDone }: { known: CoachProfile | null; onDone: (profile: CoachProfile) => void }) {
  const [answers, setAnswers] = useState<Partial<Record<keyof CoachProfile, string | number>>>({});
  const [count, setCount] = useState(0);
  const [text, setText] = useState(String(known?.[INTRO_STEPS[0]!.key] ?? ''));
  const [error, setError] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const step = INTRO_STEPS[count]!;
  useEffect(() => {
    form.current?.scrollIntoView({ block: 'nearest' });
  }, [count]);

  const answer = (said: string) => {
    const parsed = parseIntroAnswer(step.key, said);
    if (!parsed.ok) return setError(parsed.error);
    const all = { ...answers, [step.key]: parsed.value };
    setError(null);
    const next = INTRO_STEPS[count + 1];
    if (!next) return onDone(all as CoachProfile);
    setAnswers(all);
    setCount(count + 1);
    setText(String(known?.[next.key] ?? ''));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    answer(text);
  };
  return (
    <div className="stack">
      <ol className="chat" aria-live="polite">
        {INTRO_STEPS.slice(0, count + 1).flatMap(({ key, question }, i) => [
          <li key={key}>{question}</li>,
          i < count ? <li key={`${key}-answer`} className="mine">{answers[key]}</li> : null,
        ])}
      </ol>
      <form ref={form} className="stack" onSubmit={submit} noValidate>
        {step.chips ? <div className="row">{step.chips.map((chip) => <Chip key={chip} label={chip} onPress={() => answer(chip)} />)}</div> : null}
        <div className="row">
          <TextField
            key={step.key} className="grow" aria-label="Your answer" placeholder={step.placeholder} inputMode={MODES[step.keyboard]}
            autoCapitalize="sentences" autoFocus value={text} onChangeText={setText}
          />
          <Button type="submit" label="Answer" />
        </div>
        {error ? <p role="alert" className="oev-error">{error}</p> : null}
        <p className="oev-note">Question {count + 1} of {INTRO_STEPS.length}</p>
      </form>
    </div>
  );
}
