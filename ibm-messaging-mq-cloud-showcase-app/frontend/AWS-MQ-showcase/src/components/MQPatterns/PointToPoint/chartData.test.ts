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

// Tests the chart data helpers in chartData.ts.

import {
  EMPTY_AXIS_MAX,
  FALLBACK_MAX_DEPTH,
  MAX_POINTS,
  buildSnapshot,
  emptyAxisDomain,
  findNearLimit,
  highestMaxDepth,
  toBarData,
  writeTick,
} from './chartData';
import type { MQFlowNode } from '../../../types';

const queueNode = (id: string, queueName: string) =>
  ({
    id,
    type: 'queue',
    position: { x: 0, y: 0 },
    data: { role: 'q', queueName },
  }) as unknown as MQFlowNode;

const producerNode = {
  id: 'p',
  type: 'producer',
  position: { x: 0, y: 0 },
  data: { role: 'Producer' },
} as unknown as MQFlowNode;

const at = (ms: number) => new Date(ms);

describe('chartData', () => {
  describe('emptyAxisDomain', () => {
    it('fixes the axis to 0..10 while every value is 0 or there is no data', () => {
      expect(emptyAxisDomain([])).toEqual([0, EMPTY_AXIS_MAX]);
      expect(emptyAxisDomain([0, 0, 0])).toEqual([0, EMPTY_AXIS_MAX]);
    });

    it('lets the axis scale by itself once any value is above 0', () => {
      expect(emptyAxisDomain([0, 3, 0])).toBeUndefined();
    });
  });

  describe('buildSnapshot', () => {
    const nodes = [producerNode, queueNode('q1', 'A'), queueNode('q2', 'B')];

    it('uses the polled depth of each queue', () => {
      const snapshot = buildSnapshot(nodes, { q1: 2, q2: 4 }, []);

      expect(snapshot.map((q) => [q.name, q.depth])).toEqual([
        ['A', 2],
        ['B', 4],
      ]);
    });

    it('leaves out queues with no depth yet and nodes that are not queues', () => {
      const snapshot = buildSnapshot(nodes, { q2: 1 }, []);

      expect(snapshot.map((q) => q.name)).toEqual(['B']);
    });

    it('turns a depth sent as text into a number', () => {
      const snapshot = buildSnapshot(
        nodes,
        { q1: '7' as unknown as number },
        []
      );

      expect(snapshot[0].depth).toBe(7);
    });

    it('takes the max depth from the queue data, or falls back to 5000', () => {
      const snapshot = buildSnapshot(nodes, { q1: 1, q2: 1 }, [
        { name: 'A', depth: 0, maxDepth: 100 },
      ]);

      expect(snapshot.map((q) => q.maxDepth)).toEqual([
        100,
        FALLBACK_MAX_DEPTH,
      ]);
    });

    it('keeps one entry per queue name', () => {
      const twins = [queueNode('q1', 'A'), queueNode('q2', 'A')];

      const snapshot = buildSnapshot(twins, { q1: 1, q2: 2 }, []);

      expect(snapshot).toHaveLength(1);
    });
  });

  describe('writeTick', () => {
    const snap = (name: string, depth: number) => ({
      name,
      depth,
      maxDepth: 100,
    });

    it('adds a point per queue', () => {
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

    it('removes the series of queues that are gone', () => {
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

  describe('toBarData', () => {
    it('gives one bar per queue, named after the queue', () => {
      expect(toBarData([{ name: 'A', depth: 3, maxDepth: 10 }])).toEqual([
        { group: 'A', key: 'A', value: 3 },
      ]);
    });
  });

  describe('findNearLimit', () => {
    it('is null below 80%', () => {
      expect(
        findNearLimit([{ name: 'A', depth: 79, maxDepth: 100 }])
      ).toBeNull();
    });

    it('reports the queue at 80% with its rounded percent', () => {
      expect(findNearLimit([{ name: 'A', depth: 80, maxDepth: 100 }])).toEqual({
        name: 'A',
        depth: 80,
        maxDepth: 100,
        percent: 80,
      });
    });

    it('reports the queue that is closest to its limit', () => {
      const alert = findNearLimit([
        { name: 'A', depth: 85, maxDepth: 100 },
        { name: 'B', depth: 95, maxDepth: 100 },
      ]);

      expect(alert?.name).toBe('B');
    });

    it('is null for no queues', () => {
      expect(findNearLimit([])).toBeNull();
    });
  });

  describe('highestMaxDepth', () => {
    it('is the highest max depth on the canvas', () => {
      expect(
        highestMaxDepth([
          { name: 'A', depth: 0, maxDepth: 100 },
          { name: 'B', depth: 0, maxDepth: 300 },
        ])
      ).toBe(300);
    });

    it('falls back to 5000 for no queues', () => {
      expect(highestMaxDepth([])).toBe(FALLBACK_MAX_DEPTH);
    });
  });
});
