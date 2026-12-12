import { useCallback, useSyncExternalStore } from 'react';
import { safeRemoveItem, safeSetItem } from './safeStorage';
import type { Person, Screening, TestId, TestResult } from './types';

/**
 * Local-only persistence. Nothing ever leaves the device unless the user shares the referral card / CSV.
 * - current screening: the person being screened right now
 * - register: finished screenings (community health worker mode keeps many)
 */
const CUR_KEY = 'sehatkit.current.v1';
const REG_KEY = 'sehatkit.register.v1';

type Listener = () => void;
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((l) => l());

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

let current: Screening | null = read<Screening | null>(CUR_KEY, null);
let register: Screening[] = read<Screening[]>(REG_KEY, []);

/** Save to localStorage when possible; the in-memory state stays the source of truth if storage is blocked/full. */
function persist() {
  if (current) safeSetItem(CUR_KEY, JSON.stringify(current));
  else safeRemoveItem(CUR_KEY);
  safeSetItem(REG_KEY, JSON.stringify(register));
  emit();
}

export const uid = (): string =>
  (typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`
  ).slice(0, 12);

export function newPerson(p: Omit<Person, 'id' | 'createdAt'> = {}): Person {
  return { id: uid(), createdAt: Date.now(), ...p };
}

export function startScreening(person: Person): Screening {
  current = { id: uid(), person, results: {}, startedAt: Date.now(), updatedAt: Date.now() };
  persist();
  return current;
}

export function getCurrent(): Screening {
  if (!current) startScreening(newPerson());
  return current!;
}

export function updatePerson(patch: Partial<Person>): void {
  const s = getCurrent();
  current = { ...s, person: { ...s.person, ...patch }, updatedAt: Date.now() };
  // keep the register copy in sync when this screening is already registered
  if (register.some((r) => r.id === current!.id)) {
    register = register.map((r) => (r.id === current!.id ? current! : r));
  }
  persist();
}

export function saveResult(result: TestResult): void {
  const s = getCurrent();
  current = { ...s, results: { ...s.results, [result.testId]: result }, updatedAt: Date.now() };
  // keep the register in sync so a half-finished screening is never lost
  register = [current, ...register.filter((r) => r.id !== current!.id)];
  persist();
}

export function clearResult(testId: TestId): void {
  const s = getCurrent();
  const results = { ...s.results };
  delete results[testId];
  current = { ...s, results, updatedAt: Date.now() };
  persist();
}

export function openScreening(id: string): void {
  const s = register.find((r) => r.id === id);
  if (s) {
    current = s;
    persist();
  }
}

export function deleteScreening(id: string): void {
  register = register.filter((r) => r.id !== id);
  if (current?.id === id) current = null;
  persist();
}

export function clearAll(): void {
  register = [];
  current = null;
  persist();
}

export function getRegister(): Screening[] {
  return register;
}

function subscribe(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useCurrent(): Screening | null {
  return useSyncExternalStore(subscribe, () => current);
}

export function useRegister(): Screening[] {
  return useSyncExternalStore(subscribe, () => register);
}

export function useSaveResult() {
  return useCallback((r: TestResult) => saveResult(r), []);
}
