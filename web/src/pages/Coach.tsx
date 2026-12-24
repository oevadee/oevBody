import { Button, Card, Loading } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { parseCoachReply, profileLine, type CoachReply } from '@/features/coach/coach';
import { formatTarget, weekdayName } from '@/features/training/plan';
import { dayKey } from '@/lib/date';

import { callFunction } from '../account/client';
import { useData } from '../data/DataProvider';
import { coachRequest } from '../data/derive';
import { useRouter } from '../router';
import { BackLink } from '../ui/BackLink';
import { CoachIntro } from '../ui/CoachIntro';

export function CoachPage() {
  const { plan, workouts, profile, saveProfile, usePlan: replacePlan } = useData();
  const { navigate } = useRouter();
  const [isIntroducing, setIntroducing] = useState(false);
  const [request, setRequest] = useState('');
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState<CoachReply | null>(null);

  if (!profile || isIntroducing) {
    return (
      <div className="stack">
        <BackLink href="/train" label="Train" />
        <h1 className="title">Your coach</h1>
        <CoachIntro
          known={profile}
          onDone={(next) => {
            saveProfile(next);
            setIntroducing(false);
          }}
        />
      </div>
    );
  }
  const hasPlan = Object.keys(plan).length > 0;

  const ask = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setReply(null);
    try {
      const parsed = parseCoachReply(await callFunction('coach', coachRequest({ plan, workouts }, profile, request, dayKey())));
      if (!parsed.ok) throw new Error(parsed.error);
      setReply(parsed.value);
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
      <Card title={profile.goal} action={<Button small variant="secondary" label="Edit" aria-label="Edit your details" onPress={() => setIntroducing(true)} />}><p className="oev-muted">{profileLine(profile)}</p></Card>
      <Card>
        <form className="stack" onSubmit={ask}>
          <label className="oev-field">
            <span className="oev-field-label">{hasPlan ? 'What should change?' : 'Anything the coach should know?'}</span>
            <textarea
              className="oev-input area" rows={3} value={request} onChange={(event) => setRequest(event.target.value)}
              maxLength={1000}
              placeholder={hasPlan ? 'Such as: more shoulders, or only 45 minutes on Fridays. Leave empty for next week’s weights.' : 'Such as: only 45 minutes on Fridays. You can leave it empty.'}
            />
          </label>
          <p className="oev-note">The coach also reads your plan and the last 4 weeks of logged sets.</p>
          <div><Button type="submit" variant={reply ? 'secondary' : 'primary'} disabled={isBusy} label={reply ? 'Ask again' : hasPlan ? 'Ask coach' : 'Write my plan'} /></div>
        </form>
      </Card>
      {isBusy ? <Loading label="Writing your week" /> : null}
      {error ? <p role="alert" className="oev-error">{error}</p> : null}
      {reply ? (
        <>
          <p className="words">{reply.summary}</p>
          <div className="grid">
            {reply.days.map((day) => (
              <Card key={day.weekday} title={day.title} action={<span className="oev-note">{weekdayName(day.weekday)}</span>}>
                <ul className="rows">
                  {day.exercises.map((e, i) => (
                    <li key={i} className="item"><span className="grow">{e.name}</span><span className="oev-note">{formatTarget(e)}</span></li>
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
