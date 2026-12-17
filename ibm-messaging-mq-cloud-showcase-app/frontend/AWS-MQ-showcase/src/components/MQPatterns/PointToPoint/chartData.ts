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

import { isQueueNode } from '../../Map/utils';
import type { TickSnapshot } from '../shared/chartData';
import type { BarChartEntry, MQFlowNode, QueueDepth } from '../../../types';

export const WARN_RATIO = 0.8;
export const HOLD_TICKS = 3;
export const FALLBACK_MAX_DEPTH = 5000;

export interface QueueSnapshot extends TickSnapshot {
  maxDepth: number;
}

export interface DepthAlert extends QueueSnapshot {
  percent: number;
}

export function buildSnapshot(
  nodes: MQFlowNode[],
  nodeDepths: Record<string, number>,
  queueData: QueueDepth[]
): QueueSnapshot[] {
  const byName = new Map<string, QueueSnapshot>();
  nodes.filter(isQueueNode).forEach((node) => {
    const depth = nodeDepths[node.id];
    if (depth === undefined) return;
    const name = node.data.queueName;
    byName.set(name, {
      name,
      depth: parseInt(String(depth), 10),
      maxDepth:
        queueData.find((q) => q.name === name)?.maxDepth ?? FALLBACK_MAX_DEPTH,
    });
  });
  return [...byName.values()];
}

export function toBarData(snapshot: QueueSnapshot[]): BarChartEntry[] {
  return snapshot.map((q) => ({ group: q.name, key: q.name, value: q.depth }));
}

// The queue closest to its max depth, if any is at WARN_RATIO or above.
export function findNearLimit(snapshot: QueueSnapshot[]): DepthAlert | null {
  let worst: DepthAlert | null = null;
  let worstRatio = 0;
  for (const q of snapshot) {
    const ratio = q.depth / q.maxDepth;
    if (ratio >= WARN_RATIO && ratio > worstRatio) {
      worstRatio = ratio;
      worst = { ...q, percent: Math.round(ratio * 100) };
    }
  }
  return worst;
}

export function highestMaxDepth(snapshot: QueueSnapshot[]): number {
  return snapshot.length
    ? Math.max(...snapshot.map((q) => q.maxDepth))
    : FALLBACK_MAX_DEPTH;
}
