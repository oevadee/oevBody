import { Button, Card, Loading } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { profileLine, type CoachReply } from '@/features/coach/coach';
import { formatTarget, weekdayName } from '@/features/training/plan';

import { useData } from '../data/store';
import { useRouter } from '../router';
import { BackLink } from '../ui/BackLink';

export function CoachPage() {
  const { profile, askCoach, usePlan: replacePlan } = useData();
  const { navigate } = useRouter();
  const [request, setRequest] = useState('');
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState<CoachReply | null>(null);

  const ask = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setReply(null);
    try {
      setReply(await askCoach(request));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The coach did not answer. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="stack">
      <BackLink href="/train" label="Train" />
      <h1 className="title">Ask coach</h1>
      <Card title={profile.goal}><p className="oev-muted">{profileLine(profile)}</p></Card>
      <form className="stack" onSubmit={ask}>
        <label className="oev-field">
          <span className="oev-field-label">What should change?</span>
          <textarea
            className="oev-input area" rows={3} value={request} onChange={(event) => setRequest(event.target.value)}
            placeholder="Such as: more shoulders, or only 45 minutes on Fridays. Leave empty for next week’s weights."
          />
        </label>
        <p className="oev-note">The coach also reads your plan and the last 4 weeks of logged sets.</p>
        <div><Button type="submit" variant={reply ? 'secondary' : 'primary'} disabled={isBusy} label={reply ? 'Ask again' : 'Ask coach'} /></div>
      </form>
      {isBusy ? <Loading label="Writing your week" /> : null}
      {error ? <p role="alert" className="oev-error">{error}</p> : null}
      {reply ? (
        <>
          <p className="words">{reply.summary}</p>
          <div className="grid">
            {reply.days.map((day) => (
              <Card key={day.weekday} title={day.title} action={<span className="oev-note">{weekdayName(day.weekday)}</span>}>
                <ul className="rows">
                  {day.exercises.map((e) => (
                    <li key={e.name} className="item"><span className="grow">{e.name}</span><span className="oev-note">{formatTarget(e)}</span></li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
          <div className="row">
            <Button
              label="Use this plan"
              onPress={() => {
                replacePlan(reply);
                navigate('/train');
              }}
            />
            <span className="oev-note">It replaces your weekly plan. Your logged workouts stay.</span>
          </div>
        </>
      ) : null}
    </div>
  );
}
