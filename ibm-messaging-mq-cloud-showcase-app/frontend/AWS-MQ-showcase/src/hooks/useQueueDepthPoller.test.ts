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

// Tests useQueueDepthPoller: polling, store writes, drain animation, error
// notifications and cleanup. The API adapter and notification hook are mocked.

import { act, renderHook } from '@testing-library/react';
import useQueueDepthPoller, { POLL_INTERVAL_MS } from './useQueueDepthPoller';
import useStore from '../components/MQPatterns/PointToPoint/store';

const adapter = vi.hoisted(() => ({
  getAllDepths: vi.fn(),
}));

vi.mock('../adapters/API.adapter', () => ({
  default: class {
    getAllDepths = adapter.getAllDepths;
  },
}));

const notify = vi.hoisted(() => vi.fn().mockReturnValue('mock-error-id'));
const dismiss = vi.hoisted(() => vi.fn());

vi.mock('./useNotification', () => ({
  default: (
    sel: (s: { notify: typeof notify; dismiss: typeof dismiss }) => unknown
  ) => sel({ notify, dismiss }),
}));

// Ids and names that match the default graph in the store.
const QUEUE_NAME = 'DEV.QUEUE.1';
const QUEUE_ID = '3';
const OUT_EDGE_ID = '3-2';

const depths = (depth: number, maxDepth = 100) => [
  { name: QUEUE_NAME, depth, maxDepth },
];

const advance = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

const isEdgeAnimated = () =>
  useStore.getState().edges.find((e) => e.id === OUT_EDGE_ID)?.animated;

describe('useQueueDepthPoller', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useStore.setState(useStore.getInitialState(), true);
    adapter.getAllDepths.mockResolvedValue(depths(0));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  describe('timing', () => {
    it('sends no request before the first interval has passed', async () => {
      renderHook(() => useQueueDepthPoller(useStore));

      await advance(POLL_INTERVAL_MS - 1);

      expect(adapter.getAllDepths).not.toHaveBeenCalled();
    });

    it('asks for the depths every 3 s', async () => {
      renderHook(() => useQueueDepthPoller(useStore));

      await advance(POLL_INTERVAL_MS);
      expect(adapter.getAllDepths).toHaveBeenCalledTimes(1);
      expect(adapter.getAllDepths).toHaveBeenCalledWith(false);

      await advance(POLL_INTERVAL_MS);
      expect(adapter.getAllDepths).toHaveBeenCalledTimes(2);
    });

    it('sends no request while no queue is on the canvas', async () => {
      act(() => useStore.getState().onDeleteNode(QUEUE_ID, true));
      renderHook(() => useQueueDepthPoller(useStore));

      await advance(POLL_INTERVAL_MS * 3);

      expect(adapter.getAllDepths).not.toHaveBeenCalled();
    });

    it('stops polling when the page unmounts', async () => {
      const { unmount } = renderHook(() => useQueueDepthPoller(useStore));
      await advance(POLL_INTERVAL_MS);
      expect(adapter.getAllDepths).toHaveBeenCalledTimes(1);

      unmount();
      await advance(POLL_INTERVAL_MS * 3);

      expect(adapter.getAllDepths).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe('store updates', () => {
    it('writes the queue data and the depth of the queue node', async () => {
      adapter.getAllDepths.mockResolvedValue(depths(7, 250));
      renderHook(() => useQueueDepthPoller(useStore));

      await advance(POLL_INTERVAL_MS);

      const state = useStore.getState();
      expect(state.queueData).toEqual(depths(7, 250));
      expect(state.nodeDepths[QUEUE_ID]).toBe(7);
      expect(state.localDepths[QUEUE_ID]).toBe(7);
    });

    it('ignores a reply that has no entry for the queue on the canvas', async () => {
      adapter.getAllDepths.mockResolvedValue([
        { name: 'OTHER.QUEUE', depth: 9, maxDepth: 10 },
      ]);
      renderHook(() => useQueueDepthPoller(useStore));

      await advance(POLL_INTERVAL_MS);

      const state = useStore.getState();
      expect(state.nodeDepths[QUEUE_ID]).toBeUndefined();
      expect(state.localDepths[QUEUE_ID]).toBeUndefined();
    });
  });

  describe('drain animation', () => {
    it('animates the edge out of the queue for 1 s when the depth drops', async () => {
      adapter.getAllDepths.mockResolvedValueOnce(depths(5));
      renderHook(() => useQueueDepthPoller(useStore));
      await advance(POLL_INTERVAL_MS);
      expect(isEdgeAnimated()).toBe(false);

      adapter.getAllDepths.mockResolvedValueOnce(depths(4));
      await advance(POLL_INTERVAL_MS);
      expect(isEdgeAnimated()).toBe(true);

      await advance(1000);
      expect(isEdgeAnimated()).toBe(false);
    });

    it('does not animate the edge when the depth grows', async () => {
      adapter.getAllDepths.mockResolvedValueOnce(depths(2));
      renderHook(() => useQueueDepthPoller(useStore));
      await advance(POLL_INTERVAL_MS);

      adapter.getAllDepths.mockResolvedValueOnce(depths(6));
      await advance(POLL_INTERVAL_MS);

      expect(isEdgeAnimated()).toBe(false);
    });
  });

  describe('errors', () => {
    it('shows a notification when the queue manager is not reachable', async () => {
      adapter.getAllDepths.mockResolvedValue(525);
      renderHook(() => useQueueDepthPoller(useStore));

      await advance(POLL_INTERVAL_MS);

      expect(notify).toHaveBeenCalledWith(
        'error',
        'The queue manager is not reachable.'
      );
    });

    it('shows a notification when the backend is not reachable and keeps polling', async () => {
      adapter.getAllDepths.mockResolvedValueOnce(505);
      renderHook(() => useQueueDepthPoller(useStore));

      await advance(POLL_INTERVAL_MS);
      expect(notify).toHaveBeenCalledWith(
        'error',
        'The backend server is not reachable.'
      );

      adapter.getAllDepths.mockResolvedValue(depths(3));
      await advance(POLL_INTERVAL_MS);
      expect(notify).toHaveBeenCalledWith('success', 'Backend connected.');
      expect(dismiss).toHaveBeenCalledWith('mock-error-id');
    });

    it('shows a recovery notification once when the backend comes back after being unreachable', async () => {
      adapter.getAllDepths
        .mockResolvedValueOnce(505)
        .mockResolvedValueOnce(505)
        .mockResolvedValue(depths(1));
      renderHook(() => useQueueDepthPoller(useStore));

      await advance(POLL_INTERVAL_MS);
      await advance(POLL_INTERVAL_MS);
      await advance(POLL_INTERVAL_MS);

      const successCalls = notify.mock.calls.filter(
        ([kind, title]) => kind === 'success' && title === 'Backend connected.'
      );
      expect(successCalls).toHaveLength(1);
    });

    it('logs a thrown error without a notification and keeps polling', async () => {
      const log = vi.spyOn(console, 'log').mockImplementation(() => {});
      const error = new Error('boom');
      adapter.getAllDepths.mockRejectedValueOnce(error);
      renderHook(() => useQueueDepthPoller(useStore));

      await advance(POLL_INTERVAL_MS);
      expect(log).toHaveBeenCalledWith(error);
      expect(notify).not.toHaveBeenCalled();

      adapter.getAllDepths.mockResolvedValue(depths(1));
      await advance(POLL_INTERVAL_MS);
      expect(useStore.getState().nodeDepths[QUEUE_ID]).toBe(1);
    });
  });
});
