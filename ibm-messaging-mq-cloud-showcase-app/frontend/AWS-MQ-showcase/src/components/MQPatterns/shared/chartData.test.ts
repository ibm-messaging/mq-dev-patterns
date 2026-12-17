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

// Tests the chart data helpers shared by the P2P and PubSub charts.

import {
  EMPTY_AXIS_MAX,
  MAX_POINTS,
  emptyAxisDomain,
  formatTime,
  wholeNumberAxis,
  writeTick,
} from './chartData';

const at = (ms: number) => new Date(ms);

describe('shared chartData', () => {
  describe('emptyAxisDomain', () => {
    it('fixes the axis to 0..10 while every value is 0 or there is no data', () => {
      expect(emptyAxisDomain([])).toEqual([0, EMPTY_AXIS_MAX]);
      expect(emptyAxisDomain([0, 0, 0])).toEqual([0, EMPTY_AXIS_MAX]);
    });

    it('lets the axis scale by itself once any value is above 0', () => {
      expect(emptyAxisDomain([0, 3, 0])).toBeUndefined();
    });
  });

  describe('wholeNumberAxis', () => {
    it('is undefined while every value is 0 or there is no data', () => {
      expect(wholeNumberAxis([])).toBeUndefined();
      expect(wholeNumberAxis([0, 0])).toBeUndefined();
    });

    it('steps by 1 with one step of headroom for small values', () => {
      expect(wholeNumberAxis([0, 2])).toEqual({
        domain: [0, 3],
        ticks: [0, 1, 2, 3],
      });
    });

    it('widens the step so there are only a few ticks for large values', () => {
      expect(wholeNumberAxis([6])).toEqual({
        domain: [0, 8],
        ticks: [0, 2, 4, 6, 8],
      });
    });

    it('only produces whole numbers', () => {
      for (const max of [1, 3, 7, 11, 23, 100]) {
        const axis = wholeNumberAxis([max]);
        expect(axis?.ticks.every(Number.isInteger)).toBe(true);
        expect(axis?.domain[1]).toBeGreaterThan(max);
      }
    });
  });

  describe('formatTime', () => {
    it('formats x-axis ticks as HH:MM:SS only', () => {
      expect(formatTime(new Date(2026, 11, 1, 14, 0, 38, 301))).toBe(
        '14:00:38'
      );
      expect(formatTime(new Date(2026, 11, 1, 9, 5, 7).getTime())).toBe(
        '09:05:07'
      );
    });
  });

  describe('writeTick', () => {
    const snap = (name: string, depth: number) => ({ name, depth });

    it('adds a point per series', () => {
      const next = writeTick([], [snap('A', 1), snap('B', 2)], at(1));

      expect(next).toEqual([
        { group: 'A', date: at(1), value: 1 },
        { group: 'B', date: at(1), value: 2 },
      ]);
    });

    it('overwrites the point of the same tick', () => {
      const first = writeTick([], [snap('A', 1)], at(1));

      const next = writeTick(first, [snap('A', 5)], at(1));

      expect(next).toEqual([{ group: 'A', date: at(1), value: 5 }]);
    });

    it('removes the series that are gone', () => {
      const first = writeTick([], [snap('A', 1), snap('B', 2)], at(1));

      const next = writeTick(first, [snap('B', 3)], at(2));

      expect(next.map((e) => e.group)).toEqual(['B', 'B']);
    });

    it('keeps only the last 30 ticks', () => {
      let series = writeTick([], [snap('A', 0)], at(0));
      for (let i = 1; i < MAX_POINTS + 10; i++) {
        series = writeTick(series, [snap('A', i)], at(i));
      }

      expect(series).toHaveLength(MAX_POINTS);
      expect(series[0].date).toEqual(at(10));
    });

    it('returns the same array when there is nothing to draw', () => {
      const prev: never[] = [];

      expect(writeTick(prev, [], at(1))).toBe(prev);
    });
  });
});
