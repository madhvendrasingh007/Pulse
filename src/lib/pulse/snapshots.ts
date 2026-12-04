import { useCallback, useEffect, useState } from "react";
import { calculateEnergy, type EnergyProfile } from "@/lib/calculations/energy";
import { eventDay, faceRoutineSteps, habitDoneOnDate, habitOnDate, localDay, weekKeys } from "@/lib/pulse/shared";
import type { FaceRoutineState, Food, Habit, WeeklyExercise, WeightLog, WorkoutCompletionEntry } from "@/lib/pulse/shared";
import type { PlannerEvent } from "@/components/planner-manager";

/** Everything a day snapshot is built from. */
export type SnapshotSource = {
  profile: EnergyProfile; activityFactor: number; habits: Habit[]; foods: Food[]; exerciseBurns: Record<string, number>;
  events: PlannerEvent[]; weeklyWorkouts: Record<string, WeeklyExercise[]>; workoutCompletions: WorkoutCompletionEntry[];
  weights: WeightLog[]; faceRoutine: FaceRoutineState;
};
export type SnapshotSet = { reps: string; weight: string; done?: boolean };
export type DaySnapshot = {
  date: string; createdAt: string; updatedAt: string;
  /** True once the day has ended and been captured automatically. */
  final?: boolean;
  /** Every time a page saved into this snapshot, newest last. */
  saves: { page: string; at: string }[];
  habits: { id: string; title: string; color: string; done: boolean }[];
  foods: { id: string; name: string; amount: string; calories: number; protein: number; carbs: number; fats: number }[];
  workouts: { id: string; name: string; focus: string; sets: number; reps: string; rest?: string; completed: boolean; actualSets: SnapshotSet[] }[];
  events: { id: string; title: string; time: string; completed: boolean }[];
  totals: { calories: number; protein: number; carbs: number; fats: number };
  exerciseBurn: number; totalBurn: number; deficit: number;
  weight: number | null;
  face: { done: number; total: number };
};

export const monthOf = (date: string) => date.slice(0, 7);
export const snapshotStorageKey = (month: string) => `pulse-snapshots-${month}`;
export const SNAPSHOT_EVENT = "pulse-snapshots-change";

export function readMonthSnapshots(month: string): Record<string, DaySnapshot> {
  try {
    const parsed = JSON.parse(localStorage.getItem(snapshotStorageKey(month)) ?? "{}") as Record<string, DaySnapshot>;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}

function writeMonthSnapshots(month: string, value: Record<string, DaySnapshot>) {
  localStorage.setItem(snapshotStorageKey(month), JSON.stringify(value));
  window.dispatchEvent(new Event(SNAPSHOT_EVENT));
  window.dispatchEvent(new Event("pulse-local-write"));
}

export function hasActivity(date: string, source: SnapshotSource) {
  return source.foods.some(food => food.date?.slice(0, 10) === date)
    || (source.exerciseBurns[date] ?? 0) > 0
    || source.habits.some(habit => !habit.archived && habit.completions?.[date] === true)
    || source.workoutCompletions.some(entry => entry.date === date)
    || source.weights.some(weight => weight.date.slice(0, 10) === date)
    || source.events.some(event => eventDay(event.date) === date)
    || (source.faceRoutine.completed[date]?.length ?? 0) > 0;
}

/** Builds the full picture of one date from current data (no saved metadata). */
export function buildDay(date: string, source: SnapshotSource): DaySnapshot {
  const now = new Date().toISOString();
  const today = localDay();
  const habits = source.habits.filter(habit => !habit.archived && habitOnDate(habit, date)).map(habit => ({ id: habit.id, title: habit.title, color: habit.color, done: habitDoneOnDate(habit, date) }));
  const foods = source.foods.filter(food => food.date?.slice(0, 10) === date).map(food => ({ id: food.id, name: food.name, amount: food.amount, calories: food.calories, protein: food.protein, carbs: food.carbs, fats: food.fats }));
  const totals = foods.reduce((sum, food) => ({ calories: sum.calories + food.calories, protein: sum.protein + food.protein, carbs: sum.carbs + food.carbs, fats: sum.fats + food.fats }), { calories: 0, protein: 0, carbs: 0, fats: 0 });
  const planned = source.weeklyWorkouts[weekKeys[new Date(`${date}T12:00:00`).getDay()]] ?? [];
  const logs = source.workoutCompletions.filter(entry => entry.date === date);
  const workouts: DaySnapshot["workouts"] = logs.map(entry => ({ id: entry.workoutId, name: entry.name, focus: entry.focus, sets: entry.sets, reps: entry.reps, rest: entry.rest, completed: Boolean(entry.completed), actualSets: (entry.actualSets ?? []).map(set => ({ ...set })) }));
  for (const item of planned) {
    if (workouts.some(workout => workout.id === item.id)) continue;
    const completed = item.completedDates?.includes(date) ?? false;
    if (!completed && date !== today) continue;
    workouts.push({ id: item.id, name: item.name, focus: item.focus ?? "General", sets: item.sets, reps: item.reps, rest: item.rest, completed, actualSets: item.actualSets.map(set => ({ ...set })) });
  }
  const exerciseBurn = source.exerciseBurns[date] ?? 0;
  const energy = calculateEnergy(source.profile, totals.calories, exerciseBurn, source.activityFactor);
  const weight = source.weights.filter(entry => entry.date.slice(0, 10) === date).slice(-1)[0]?.weight ?? null;
  const steps = faceRoutineSteps(date, source.faceRoutine.startDate, undefined, undefined, source.faceRoutine.custom).steps;
  const checked = source.faceRoutine.completed[date] ?? [];
  return {
    date, createdAt: now, updatedAt: now, saves: [], habits, foods, workouts,
    events: source.events.filter(event => eventDay(event.date) === date).map(event => ({ id: event.id, title: event.title, time: event.time, completed: Boolean(event.completed) })),
    totals, exerciseBurn, totalBurn: energy.totalBurn, deficit: energy.deficit, weight,
    face: { done: steps.filter(step => checked.includes(step.id)).length, total: steps.length },
  };
}

/** Saves (or refreshes) the snapshot for a date. Manual saves record which page asked for it and when. */
export function saveDaySnapshot(date: string, source: SnapshotSource, options: { page?: string; automatic?: boolean } = {}) {
  const month = monthOf(date);
  const all = readMonthSnapshots(month);
  const existing = all[date];
  const built = buildDay(date, source);
  const now = new Date().toISOString();
  const saves = [...(existing?.saves ?? [])];
  if (options.page) saves.push({ page: options.page, at: now });
  const next: DaySnapshot = { ...built, createdAt: existing?.createdAt ?? now, updatedAt: now, saves: saves.slice(-60), final: existing?.final || (options.automatic && date < localDay()) || undefined };
  writeMonthSnapshots(month, { ...all, [date]: next });
  return next;
}

/**
 * Finishes any past day that was never captured, or captured mid-day and edited later.
 * Runs on open and at midnight, so a closed phone never loses a day.
 */
export function finalisePastDays(source: SnapshotSource, daysBack = 62) {
  const today = localDay();
  for (let offset = 1; offset <= daysBack; offset++) {
    const day = new Date(); day.setHours(12, 0, 0, 0); day.setDate(day.getDate() - offset);
    const date = localDay(day);
    const existing = readMonthSnapshots(monthOf(date))[date];
    if (existing?.final) continue;
    if (!existing && !hasActivity(date, source)) continue;
    if (date < today) saveDaySnapshot(date, source, { automatic: true });
  }
}

/** Live-updating saved snapshots for one calendar month. */
export function useMonthSnapshots(month: string) {
  const [snapshots, setSnapshots] = useState<Record<string, DaySnapshot>>({});
  const load = useCallback(() => setSnapshots(readMonthSnapshots(month)), [month]);
  useEffect(() => {
    load();
    window.addEventListener(SNAPSHOT_EVENT, load);
    window.addEventListener("pulse-cloud-hydrated", load);
    return () => { window.removeEventListener(SNAPSHOT_EVENT, load); window.removeEventListener("pulse-cloud-hydrated", load); };
  }, [load]);
  return snapshots;
}
