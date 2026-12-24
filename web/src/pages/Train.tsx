import { Button, Card, EmptyState } from 'oev-design-system/web';
import { useState } from 'react';

import { formatTarget, volumeKg, WEEKDAYS, weekdayName, weekdayOf } from '@/features/training/plan';
import { dayKey, dayLabel } from '@/lib/date';

import { useData } from '../data/DataProvider';
import { Link, useRouter } from '../router';
import { Icon } from '../ui/icons';
import { PlanDayDialog } from '../ui/PlanDayDialog';

export function TrainPage() {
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
    <div className="stack">
      <h1 className="title">Train</h1>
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
            aria-label={`${d.long}${d.weekday === weekday ? ', today' : ''}: ${plan[d.weekday]?.title ?? 'rest'}`}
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
          <ol className="rows">
            {day.exercises.map((e, i) => (
              <li key={i} className="item">
                <span className="number">{i + 1}</span>
                <span className="grow">{e.name}</span>
                <span className="oev-note">{formatTarget(e)}</span>
              </li>
            ))}
          </ol>
        ) : <p className="oev-muted">Nothing planned{isToday ? '. Rest up, or start a workout anyway.' : '.'}</p>}
        {isToday ? <Button large label={isOpen ? 'Continue workout' : day ? 'Start workout' : 'Start a workout anyway'} onPress={start} /> : null}
      </Card>

      {isEditing ? <PlanDayDialog key={chosen} weekday={chosen} onClose={() => setEditing(false)} /> : null}

      <h2 className="oev-heading">Recent workouts</h2>
      {workouts.length === 0 ? <EmptyState title="No workouts yet" body="Start today’s workout to see it here." /> : (
        <ul className="oev-card rows flush">
          {workouts.map((w) => {
            const volume = volumeKg(w.sets);
            return (
              <li key={w.id}>
                <Link href={`/train/${w.id}`} className="item">
                  <span className="grow">{w.title}<span className="oev-note">{dayLabel(w.date, today)}{w.finished ? '' : ' · in progress'}</span></span>
                  <span className="oev-note">{w.sets.length} {w.sets.length === 1 ? 'set' : 'sets'}{volume ? ` · ${volume.toLocaleString('en-US')} kg` : ''}</span>
                  <Icon name="right" size={18} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
