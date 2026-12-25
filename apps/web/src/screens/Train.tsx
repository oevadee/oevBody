'use client';

import { dayKey, dayLabel } from '@oevbody/core/date';
import { formatTarget, volumeKg, WEEKDAYS, weekdayName, weekdayOf } from '@oevbody/core/training/plan';
import Link from 'next/link';
import { Button, Card, EmptyState, Page, Row, Rows } from 'oev-design-system/web';
import { useState } from 'react';

import { useData } from '../data/DataProvider';
import { useRouter } from '../ui/router';
import { Icon } from '../ui/icons';
import { PlanDayDialog } from '../ui/PlanDayDialog';

export function TrainScreen() {
  const { plan, workouts, profile, startWorkout } = useData();
  const { navigate } = useRouter();
  const today = dayKey();
  const weekday = weekdayOf(today);
  const [chosen, setChosen] = useState(weekday);
  const [isEditing, setEditing] = useState(false);
  const day = plan[chosen];
  const isToday = chosen === weekday;
  const isOpen = workouts.some((w) => w.date === today && !w.finished);
  const start = () => navigate(`/train/${startWorkout(today)}`);

  return (
    <Page title="Train">
      <Link href="/train/coach" className="coach">
        <Icon name="sparkles" size={28} />
        <span className="grow"><strong>Ask coach</strong><span className="oev-note">{profile ? 'Change the plan or get next week’s weights' : 'Answer a few questions and get a weekly plan'}</span></span>
        <Icon name="right" size={18} />
      </Link>

      <div className="week" role="group" aria-label="This week">
        {WEEKDAYS.map((d) => (
          <button
            key={d.weekday} type="button" aria-pressed={chosen === d.weekday}
            className={d.weekday === weekday ? 'day today' : 'day'}
            aria-current={d.weekday === weekday ? 'date' : undefined}
            onClick={() => setChosen(d.weekday)}
          >
            <span>{d.short}</span>
            <strong>{plan[d.weekday]?.title ?? 'Rest'}</strong>
          </button>
        ))}
      </div>

      <Card aria-label="Workout">
        <div className="row between">
          <div className="grow">
            <span className="oev-note">{isToday ? `Today, ${weekdayName(chosen)}` : weekdayName(chosen)}</span>
            <h2 className="big">{day?.title ?? 'Rest day'}</h2>
          </div>
          <Button small variant="secondary" label={day ? 'Edit' : 'Plan a workout'} aria-label={day ? `Edit ${weekdayName(chosen)}` : undefined} onPress={() => setEditing(true)} />
        </div>
        {day ? (
          <Rows>
            {day.exercises.map((e, i) => (
              <Row key={i} title={e.name} picture={<span className="number">{i + 1}</span>}>
                <span className="oev-note">{formatTarget(e)}</span>
              </Row>
            ))}
          </Rows>
        ) : <p className="oev-muted">Nothing planned{isToday ? '. Rest up, or start a workout anyway.' : '.'}</p>}
        {isToday ? <Button large label={isOpen ? 'Continue workout' : day ? 'Start workout' : 'Start a workout anyway'} onPress={start} /> : null}
      </Card>

      {isEditing ? <PlanDayDialog key={chosen} weekday={chosen} onClose={() => setEditing(false)} /> : null}

      {workouts.length === 0 ? <EmptyState title="No workouts yet" body="Start today’s workout to see it here." /> : (
        <Card title="Recent workouts">
          <Rows>
            {workouts.map((w) => {
              const volume = volumeKg(w.sets);
              const details = [
                dayLabel(w.date, today),
                w.finished ? null : 'In progress',
                `${w.sets.length} ${w.sets.length === 1 ? 'set' : 'sets'}`,
                volume ? `${volume.toLocaleString('en-US')} kg` : null,
              ];
              return (
                <Row key={w.id} title={w.title} lines={[details.filter(Boolean).join(' · ')]} href={`/train/${w.id}`}>
                  <Icon name="right" size={18} />
                </Row>
              );
            })}
          </Rows>
        </Card>
      )}
    </Page>
  );
}
