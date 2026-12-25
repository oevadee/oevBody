'use client';

import { parseCoachReply, profileLine, type CoachReply } from '@oevbody/core/coach/coach';
import { dayKey } from '@oevbody/core/date';
import { formatTarget, weekdayName } from '@oevbody/core/training/plan';
import { Button, Card, Loading, Page, Row, Rows, TextArea } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { callFunction } from '../account/client';
import { useData } from '../data/DataProvider';
import { coachRequest } from '../data/derive';
import { useRouter } from '../ui/router';
import { CoachIntro } from '../ui/CoachIntro';

const BACK = { href: '/train', label: 'Train' };

export function CoachScreen() {
  const { plan, workouts, profile, saveProfile, usePlan: replacePlan } = useData();
  const { navigate } = useRouter();
  const [isIntroducing, setIntroducing] = useState(false);
  const [request, setRequest] = useState('');
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState<CoachReply | null>(null);

  if (!profile || isIntroducing) {
    return (
      <Page title="Your coach" back={BACK}>
        <CoachIntro
          known={profile}
          onDone={(next) => {
            saveProfile(next);
            setIntroducing(false);
          }}
        />
      </Page>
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
    <Page title="Ask coach" back={BACK}>
      <Card title={profile.goal} action={<Button small variant="secondary" label="Edit" aria-label="Edit your details" onPress={() => setIntroducing(true)} />}><p className="oev-muted">{profileLine(profile)}</p></Card>
      <Card>
        <form className="stack" onSubmit={ask}>
          <TextArea
            label={hasPlan ? 'What should change?' : 'Anything the coach should know?'}
            note="The coach also reads your plan and the last 4 weeks of logged sets."
            maxLength={1000}
            placeholder={hasPlan ? 'Such as: more shoulders, or only 45 minutes on Fridays. Leave empty for next week’s weights.' : 'Such as: only 45 minutes on Fridays. You can leave it empty.'}
            value={request}
            onChangeText={setRequest}
          />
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
                <Rows>
                  {day.exercises.map((e, i) => (
                    <Row key={i} title={e.name}><span className="oev-note">{formatTarget(e)}</span></Row>
                  ))}
                </Rows>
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
    </Page>
  );
}
