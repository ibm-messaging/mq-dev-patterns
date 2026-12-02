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

// Tests the Queue node: label, depth read from the store, local depth, info
// popover and delete button.

import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReactFlowProvider } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import QueueNode from './Queue.node';
import useStore from '../MQPatterns/PointToPoint/store';
import type { QueueFlowNode } from '../../types';

const QUEUE_NAME = 'DEV.QUEUE.1';
const QUEUE_ID = '3';

type QueueData = QueueFlowNode['data'];

function buildProps(data: Partial<QueueData> = {}): NodeProps<QueueFlowNode> {
  return {
    id: QUEUE_ID,
    type: 'queue',
    data: { role: 'q', depth: 0, queueName: QUEUE_NAME, ...data },
    selected: false,
    dragging: false,
    draggable: true,
    selectable: true,
    deletable: true,
    zIndex: 0,
    isConnectable: true,
    positionAbsoluteX: 0,
    positionAbsoluteY: 0,
  };
}

// Returns the node as an element, so a test can pass it to rerender().
const tree = (data?: Partial<QueueData>) => (
  <ReactFlowProvider>
    <QueueNode {...buildProps(data)} />
  </ReactFlowProvider>
);

const renderQueue = (data?: Partial<QueueData>) => render(tree(data));

const getInfoButton = () =>
  screen.queryByRole('button', { name: 'Messages waiting in queue' });

describe('QueueNode', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useStore.setState(useStore.getInitialState(), true);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('rendering', () => {
    it('shows the queue name, the label and an empty depth', () => {
      renderQueue();

      expect(screen.getByText('QUEUE')).toBeInTheDocument();
      expect(screen.getByText(QUEUE_NAME)).toBeInTheDocument();
      expect(screen.getByText('0 / 5000 msgs')).toBeInTheDocument();
      expect(screen.getByText('Active')).toBeInTheDocument();
    });

    // A queue named APP.REPLIES.* is labelled REPLY QUEUE.
    it('labels a reply queue differently', () => {
      renderQueue({ queueName: 'APP.REPLIES.1' });

      expect(screen.getByText('REPLY QUEUE')).toBeInTheDocument();
    });

    it('has no info button while the queue is empty', () => {
      renderQueue();

      expect(getInfoButton()).not.toBeInTheDocument();
    });

    it('removes the queue and its edges when deleted', async () => {
      vi.useRealTimers();
      const user = userEvent.setup();
      renderQueue();

      await user.click(screen.getByRole('button', { name: 'Delete Queue' }));

      const state = useStore.getState();
      expect(state.nodes.find((n) => n.id === QUEUE_ID)).toBeUndefined();
      expect(state.edges).toEqual([]);
    });
  });

  describe('depth from the store', () => {
    it('does not call the API itself: the page poller fills the store', () => {
      renderQueue();

      expect(vi.getTimerCount()).toBe(0);
    });

    it('shows the depth and max depth the store holds for this queue', () => {
      useStore.setState({
        nodeDepths: { [QUEUE_ID]: 7 },
        queueData: [
          { name: 'OTHER.QUEUE', depth: 99, maxDepth: 10 },
          { name: QUEUE_NAME, depth: 7, maxDepth: 100 },
        ],
      });
      renderQueue();

      expect(screen.getByText('7 / 100 msgs')).toBeInTheDocument();
      expect(screen.getByText('Max depth:').parentElement).toHaveTextContent(
        'Max depth: 100'
      );
    });

    it('keeps the default max depth when the store has none for this queue', () => {
      useStore.setState({
        nodeDepths: { [QUEUE_ID]: 2 },
        queueData: [{ name: 'OTHER.QUEUE', depth: 3, maxDepth: 10 }],
      });
      renderQueue();

      expect(screen.getByText('2 / 5000 msgs')).toBeInTheDocument();
    });

    it('follows the store when the poller writes new depths', () => {
      renderQueue();

      act(() => {
        useStore
          .getState()
          .updateQueueData([{ name: QUEUE_NAME, depth: 4, maxDepth: 50 }]);
        useStore.getState().setNodeDepth(QUEUE_ID, 4);
      });

      expect(screen.getByText('4 / 50 msgs')).toBeInTheDocument();
    });
  });

  describe('local depth', () => {
    it('shows the depth held in the store instead of the polled one', () => {
      renderQueue();

      act(() => useStore.getState().sendMessages('1', 3));

      expect(screen.getByText('3 / 5000 msgs')).toBeInTheDocument();
    });
  });

  describe('info popover', () => {
    it('shows the info button once the queue holds messages', () => {
      renderQueue();

      act(() => useStore.getState().setNodeDepth(QUEUE_ID, 2));

      expect(getInfoButton()).toBeInTheDocument();
    });

    it('opens automatically when a message lands', () => {
      const { rerender } = renderQueue();
      act(() => useStore.getState().setNodeDepth(QUEUE_ID, 1));

      rerender(tree({ landCount: 1 }));

      expect(getInfoButton()).toHaveAttribute('aria-expanded', 'true');
    });

    it('says one message is waiting, in the singular', () => {
      const { rerender } = renderQueue();
      act(() => useStore.getState().setNodeDepth(QUEUE_ID, 1));
      rerender(tree({ landCount: 1 }));

      expect(screen.getByText(/^There (is|are)/)).toHaveTextContent(
        'There is 1 message waiting in DEV.QUEUE.1'
      );
    });

    it('uses the plural for several messages', () => {
      renderQueue();

      act(() => useStore.getState().sendMessages('1', 3));

      expect(screen.getByText(/^There (is|are)/)).toHaveTextContent(
        'There are 3 messages waiting in DEV.QUEUE.1'
      );
    });

    it('closes with the close button and stays closed for later messages', () => {
      const { rerender } = renderQueue();
      act(() => useStore.getState().setNodeDepth(QUEUE_ID, 1));
      rerender(tree({ landCount: 1 }));

      act(() => screen.getByRole('button', { name: 'Close' }).click());
      expect(getInfoButton()).toHaveAttribute('aria-expanded', 'false');

      rerender(tree({ landCount: 2 }));
      expect(getInfoButton()).toHaveAttribute('aria-expanded', 'false');
    });

    it('closes on Escape and stays closed for later messages', () => {
      const { rerender } = renderQueue();
      act(() => useStore.getState().setNodeDepth(QUEUE_ID, 1));
      rerender(tree({ landCount: 1 }));
      expect(getInfoButton()).toHaveAttribute('aria-expanded', 'true');

      // The popover only reacts to Escape pressed inside its content.
      act(() => {
        screen
          .getByRole('button', { name: 'Close' })
          .dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
          );
      });
      expect(getInfoButton()).toHaveAttribute('aria-expanded', 'false');

      rerender(tree({ landCount: 2 }));
      expect(getInfoButton()).toHaveAttribute('aria-expanded', 'false');
    });

    it('closes when the user clicks outside the popover', () => {
      const { rerender } = renderQueue();
      act(() => useStore.getState().setNodeDepth(QUEUE_ID, 1));
      rerender(tree({ landCount: 1 }));

      act(() => document.body.click());

      expect(getInfoButton()).toHaveAttribute('aria-expanded', 'false');
    });

    it('toggles from the info button', () => {
      const { rerender } = renderQueue();
      act(() => useStore.getState().setNodeDepth(QUEUE_ID, 1));
      rerender(tree({ landCount: 1 }));

      act(() => getInfoButton()?.click());
      expect(getInfoButton()).toHaveAttribute('aria-expanded', 'false');

      act(() => getInfoButton()?.click());
      expect(getInfoButton()).toHaveAttribute('aria-expanded', 'true');
    });

    it('closes and hides the button once the queue is drained', () => {
      const { rerender } = renderQueue();
      act(() => useStore.getState().setNodeDepth(QUEUE_ID, 1));
      rerender(tree({ landCount: 1 }));
      expect(getInfoButton()).toBeInTheDocument();

      act(() => useStore.getState().setNodeDepth(QUEUE_ID, 0));

      expect(getInfoButton()).not.toBeInTheDocument();
    });

    it('closes when the drain counter increases', () => {
      const { rerender } = renderQueue();
      act(() => useStore.getState().setNodeDepth(QUEUE_ID, 2));
      rerender(tree({ landCount: 1 }));
      expect(getInfoButton()).toHaveAttribute('aria-expanded', 'true');

      rerender(tree({ landCount: 1, drainCount: 1 }));

      expect(getInfoButton()).toHaveAttribute('aria-expanded', 'false');
    });
  });
});
