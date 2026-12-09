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

// Tests buildTopicSnapshot: one entry per topic, with its subscriber count.

import { buildTopicSnapshot } from './chartData';
import type { MQFlowNode } from '../../../types';

const topic = (id: string, queueName: string) =>
  ({
    id,
    type: 'queue',
    position: { x: 0, y: 0 },
    data: { role: 'q', depth: 0, queueName },
  }) as unknown as MQFlowNode;

const subscriber = (id: string, connectedQueue: string) =>
  ({
    id,
    type: 'consumer',
    position: { x: 0, y: 0 },
    data: { role: 'Consumer', label: 'Subscriber', connectedQueue },
  }) as unknown as MQFlowNode;

const publisher = (id: string, connectedQueue: string) =>
  ({
    id,
    type: 'producer',
    position: { x: 0, y: 0 },
    data: { role: 'Producer', label: 'Publisher', connectedQueue },
  }) as unknown as MQFlowNode;

describe('buildTopicSnapshot', () => {
  it('counts the subscribers of each topic', () => {
    const nodes = [
      topic('t1', 'A'),
      topic('t2', 'B'),
      subscriber('s1', 'A'),
      subscriber('s2', 'A'),
      subscriber('s3', 'B'),
    ];

    expect(buildTopicSnapshot(nodes)).toEqual([
      { name: 'A', depth: 2 },
      { name: 'B', depth: 1 },
    ]);
  });

  it('reports 0 for a topic without subscribers', () => {
    expect(buildTopicSnapshot([topic('t1', 'A')])).toEqual([
      { name: 'A', depth: 0 },
    ]);
  });

  it('does not count publishers', () => {
    const nodes = [topic('t1', 'A'), publisher('p1', 'A')];

    expect(buildTopicSnapshot(nodes)[0].depth).toBe(0);
  });

  it('gives an empty snapshot when there is no topic', () => {
    expect(buildTopicSnapshot([subscriber('s1', 'A')])).toEqual([]);
  });
});
