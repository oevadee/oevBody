'use client';

import { dayLabel } from '@oevbody/core/date';
import { formatSet, formatTarget, nextSetPrefill, parseSet, volumeKg, type PlannedExercise } from '@oevbody/core/training/plan';
import { Button, Card, ConfirmDialog, EmptyState, IconButton, Page, Row, Rows, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { useData } from '../data/DataProvider';
import type { Workout } from '../data/types';
import { useRouter } from '../ui/router';
import { Icon } from '../ui/icons';

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function WorkoutScreen({ id }: { id: string }) {
  const { workouts, plan, finishWorkout, deleteWorkout } = useData();
  const { navigate } = useRouter();
  const [added, setAdded] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [isDeleting, setDeleting] = useState(false);
  const [isDeleted, setDeleted] = useState(false);
  const workout = workouts.find((w) => w.id === id);
  if (isDeleted) return null; // The list is about to open.
  if (!workout) {
    return <EmptyState title="This workout is gone" body="It may have been deleted." action={{ label: 'Go to Train', onPress: () => navigate('/train') }} />;
  }

  // In the order of the plan, then what was added. A finished workout shows only what was done.
  const planned = (workout.weekday ? plan[workout.weekday] : undefined)?.exercises ?? [];
  const names = [...(workout.finished ? [] : planned.map((e) => e.name)), ...workout.sets.map((s) => s.exercise), ...added];
  const exercises = names.filter((n, i) => names.findIndex((other) => same(n, other)) === i);
  const volume = volumeKg(workout.sets);

  const details = [
    dayLabel(workout.date),
    `${workout.sets.length} ${workout.sets.length === 1 ? 'set' : 'sets'}`,
    volume ? `${volume.toLocaleString('en-US')} kg` : null,
    workout.finished ? 'Finished' : null,
  ];

  const addExercise = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim()) setAdded((now) => [...now, name.trim()]);
    setName('');
  };
  const finish = () => {
    finishWorkout(id, !workout.finished);
    if (!workout.finished) navigate('/train');
  };

  return (
    <Page
      title={workout.title}
      subtitle={details.filter(Boolean).join(' · ')}
      back={{ href: '/train', label: 'Train' }}
      actions={
        <Button variant={workout.finished ? 'secondary' : 'primary'} label={workout.finished ? 'Edit workout' : 'Finish workout'} onPress={finish} />
      }
    >
      {exercises.length === 0 ? (
        <EmptyState title="No exercises yet" body={workout.finished ? 'Edit the workout to add one.' : 'Add your first exercise below to log a set.'} />
      ) : (
        <div className="grid">
          {exercises.map((exercise) => (
            <ExerciseCard key={exercise} workout={workout} name={exercise} planned={planned.find((e) => same(e.name, exercise))} />
          ))}
        </div>
      )}
      {workout.finished ? null : (
        <form className="row" onSubmit={addExercise}>
          <TextField className="grow" aria-label="Another exercise" placeholder="Another exercise" autoCapitalize="sentences" maxLength={200} value={name} onChangeText={setName} />
          <Button type="submit" variant="secondary" label="Add exercise" />
        </form>
      )}
      <div><Button variant="danger" label="Delete workout" onPress={() => setDeleting(true)} /></div>
      <ConfirmDialog
        open={isDeleting}
        title="Delete this workout?"
        message="Its sets are deleted too."
        confirmLabel="Delete workout"
        destructive
        onConfirm={() => {
          setDeleted(true);
          deleteWorkout(id);
          navigate('/train');
        }}
        onCancel={() => setDeleting(false)}
      />
    </Page>
  );
}

function ExerciseCard({ workout, name, planned }: { workout: Workout; name: string; planned?: PlannedExercise }) {
  const { workouts, logSet, deleteSet } = useData();
  const [typed, setTyped] = useState<{ reps: string; weight: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sets = workout.sets.filter((s) => same(s.exercise, name));
  const before = workouts.find((w) => w.date < workout.date && w.sets.some((s) => same(s.exercise, name)));
  const lastTime = before?.sets.filter((s) => same(s.exercise, name)) ?? [];
  const shown = typed ?? nextSetPrefill(sets, lastTime, planned);

  const log = (event: FormEvent) => {
    event.preventDefault();
    const set = parseSet(shown.reps, shown.weight);
    setError(set.ok ? null : set.error);
    if (!set.ok) return;
    logSet(workout.id, name, { reps: set.reps, weightKg: set.weightKg });
    setTyped(null);
  };
  return (
    <Card title={name} action={planned && !workout.finished ? <span className="oev-note one-line">{formatTarget(planned)}</span> : null}>
      {before && !workout.finished ? <p className="oev-note">Last time, {dayLabel(before.date)}: {lastTime.map(formatSet).join(', ')}</p> : null}
      {sets.length ? (
        <Rows>
          {sets.map((s, i) => (
            <Row key={s.id} title={formatSet(s)} picture={<span className="number">{i + 1}</span>}>
              {workout.finished ? null : (
                <IconButton size={32} icon={<Icon name="close" size={16} />} label={`Delete set ${i + 1} of ${name}`} onPress={() => deleteSet(s.id)} />
              )}
            </Row>
          ))}
        </Rows>
      ) : null}
      {workout.finished ? null : (
        <form className="set-form" onSubmit={log}>
          <TextField label="Reps" aria-label={`Reps of ${name}`} inputMode="numeric" value={shown.reps} onChangeText={(reps) => setTyped({ ...shown, reps })} />
          <TextField label="Weight, kg" aria-label={`Weight of ${name} in kg`} inputMode="decimal" value={shown.weight} onChangeText={(weight) => setTyped({ ...shown, weight })} />
          <Button type="submit" variant="soft" label="Log set" aria-label={`Log set of ${name}`} />
        </form>
      )}
      {error ? <p role="alert" className="oev-error">{error}</p> : null}
    </Card>
  );
}
