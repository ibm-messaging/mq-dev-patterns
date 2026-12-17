/**
 * Copyright 2026 IBM Corp.
 *
 * Licensed under the Apache License, Version 2.0 (the 'License');
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 **/

import type { DepthSeriesEntry } from '../../../types';

export const MAX_POINTS = 30;
export const EMPTY_AXIS_MAX = 10;

// One value per series (a queue or a topic) at one tick.
export interface TickSnapshot {
  name: string;
  depth: number;
}

export function writeTick(
  prev: DepthSeriesEntry[],
  snapshot: TickSnapshot[],
  date: Date
): DepthSeriesEntry[] {
  if (!prev.length && !snapshot.length) return prev;
  const names = new Set(snapshot.map((q) => q.name));
  const time = date.getTime();
  const next = [
    ...prev.filter((e) => names.has(e.group) && e.date.getTime() !== time),
    ...snapshot.map((q) => ({ group: q.name, date, value: q.depth })),
  ];
  const ticks = [...new Set(next.map((e) => e.date.getTime()))].sort(
    (a, b) => a - b
  );
  if (ticks.length <= MAX_POINTS) return next;
  const oldest = ticks[ticks.length - MAX_POINTS];
  return next.filter((e) => e.date.getTime() >= oldest);
}

// Fixed 0..10 axis while all values are 0, else undefined (auto scale).
export function emptyAxisDomain(
  values: number[]
): [number, number] | undefined {
  return values.every((v) => v === 0) ? [0, EMPTY_AXIS_MAX] : undefined;
}

export interface WholeNumberAxis {
  domain: [number, number];
  ticks: number[];
}

// Whole-number ticks with one step of headroom above the highest value (at most
// 7 ticks). Returns undefined while all values are 0 (see emptyAxisDomain).
export function wholeNumberAxis(values: number[]): WholeNumberAxis | undefined {
  const max = Math.max(0, ...values);
  if (max === 0) return undefined;
  const step = Math.ceil(max / 5);
  const top = (Math.floor(max / step) + 1) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  return { domain: [0, top], ticks };
}

const pad = (n: number) => String(n).padStart(2, '0');

export const formatTime = (tick: number | Date): string => {
  const d = new Date(tick);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};
