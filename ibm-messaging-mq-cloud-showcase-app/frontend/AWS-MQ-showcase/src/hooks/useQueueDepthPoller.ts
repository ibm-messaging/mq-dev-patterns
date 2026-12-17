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

import { useEffect, useRef } from 'react';
import useNotification from './useNotification';
import APIAdapter from '../adapters/API.adapter';
import { isQueueNode } from '../components/Map/utils';
import type { P2PStoreState, QueueDepth } from '../types';

export const POLL_INTERVAL_MS = 3000;
const DRAIN_ANIMATION_MS = 1000;

type PollerState = Pick<
  P2PStoreState,
  | 'nodes'
  | 'edges'
  | 'updateQueueData'
  | 'setNodeDepth'
  | 'changeEdgeAnimationFromNodeId'
>;

interface PollerStore {
  getState: () => PollerState;
}

// Polls queue depths every 3 s into the store. Idle while no queue is on the canvas.
export default function useQueueDepthPoller(store: PollerStore): void {
  const notify = useNotification((s) => s.notify);
  const dismiss = useNotification((s) => s.dismiss);
  const wasUnreachableRef = useRef(false);
  const errorNotificationIdRef = useRef<string | null>(null);
  useEffect(() => {
    const adapter = new APIAdapter();
    const previousDepths: Record<string, number> = {};
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const apply = (result: QueueDepth[]) => {
      const state = store.getState();
      state.updateQueueData(result);
      state.nodes.filter(isQueueNode).forEach((node) => {
        const entry = result.find((q) => q.name === node.data.queueName);
        if (!entry) return;
        state.setNodeDepth(node.id, entry.depth);
        if (entry.depth < (previousDepths[node.id] ?? 0)) {
          const outEdge = store
            .getState()
            .edges.find((e) => e.source === node.id);
          if (outEdge) {
            state.changeEdgeAnimationFromNodeId(outEdge.source, true);
            setTimeout(
              () =>
                store
                  .getState()
                  .changeEdgeAnimationFromNodeId(outEdge.source, false),
              DRAIN_ANIMATION_MS
            );
          }
        }
        previousDepths[node.id] = entry.depth;
      });
    };

    const poll = async () => {
      if (cancelled) return;
      try {
        if (store.getState().nodes.some(isQueueNode)) {
          const result = await adapter.getAllDepths(false);
          if (!cancelled) {
            if (Array.isArray(result)) {
              if (wasUnreachableRef.current) {
                wasUnreachableRef.current = false;
                if (errorNotificationIdRef.current) {
                  dismiss(errorNotificationIdRef.current);
                  errorNotificationIdRef.current = null;
                }
                notify('success', 'Backend connected.');
              }
              apply(result);
            } else if (result === 525) {
              wasUnreachableRef.current = true;
              errorNotificationIdRef.current =
                notify('error', 'The queue manager is not reachable.') ??
                errorNotificationIdRef.current;
            } else if (result === 505) {
              wasUnreachableRef.current = true;
              errorNotificationIdRef.current =
                notify('error', 'The backend server is not reachable.') ??
                errorNotificationIdRef.current;
            }
          }
        }
      } catch (e) {
        console.log(e);
      }
      if (!cancelled) timer = setTimeout(poll, POLL_INTERVAL_MS);
    };

    timer = setTimeout(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [store]);
}
