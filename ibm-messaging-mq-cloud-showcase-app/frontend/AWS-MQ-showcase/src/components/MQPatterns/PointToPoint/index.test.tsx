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

// Tests the point-to-point page (PointToPoint/index.tsx): the charts follow the
// polled depth, tick every 15 s, keep 30 ticks, and show the max depth line and
// alert. The canvas, the poller and the charts library are mocked.

import { act, render, screen } from '@testing-library/react';
import PointPointIndex from './index';
import useStore from './store';
import useQueueDepthPoller from '../../../hooks/useQueueDepthPoller';
import { HOLD_TICKS } from './chartData';
import { MAX_POINTS } from '../shared/chartData';

vi.mock('./map', () => ({ default: () => <div data-testid="flow" /> }));

vi.mock('../../../hooks/useQueueDepthPoller', () => ({ default: vi.fn() }));

type ChartMockProps = {
  data: unknown;
  options: { axes: { left: { thresholds: { value: number }[] } } };
};

const thresholdOf = ({ options }: ChartMockProps) =>
  options.axes.left.thresholds[0]?.value ?? '';

vi.mock('@carbon/charts-react', () => ({
  LineChart: (props: ChartMockProps) => (
    <div data-testid="line-chart" data-threshold={thresholdOf(props)}>
      {JSON.stringify(props.data)}
    </div>
  ),
  GroupedBarChart: (props: ChartMockProps) => (
    <div data-testid="bar-chart" data-threshold={thresholdOf(props)}>
      {JSON.stringify(props.data)}
    </div>
  ),
}));

const QUEUE = 'DEV.QUEUE.1';
const QUEUE_NODE_ID = '3';
const TICK_MS = 15000;

const chartData = (testId: string) =>
  JSON.parse(screen.getByTestId(testId).textContent ?? '[]');

const setDepth = (depth: number) =>
  act(() => useStore.getState().setNodeDepth(QUEUE_NODE_ID, depth));

const setMaxDepth = (maxDepth: number) =>
  act(() =>
    useStore.getState().updateQueueData([{ name: QUEUE, depth: 0, maxDepth }])
  );

const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('PointToPoint index', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useStore.setState(useStore.getInitialState(), true);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('before any depth is known', () => {
    it('shows the flow and starts the depth poller on this store', () => {
      render(<PointPointIndex />);

      expect(screen.getByTestId('flow')).toBeInTheDocument();
      expect(useQueueDepthPoller).toHaveBeenCalledWith(useStore);
    });

    it('shows both charts empty, with a "No data" note on each', () => {
      render(<PointPointIndex />);

      expect(chartData('line-chart')).toEqual([]);
      expect(chartData('bar-chart')).toEqual([]);
      expect(screen.getAllByText('No data')).toHaveLength(2);
    });

    it('draws nothing on the 15 s tick', () => {
      render(<PointPointIndex />);

      tick(TICK_MS);

      expect(chartData('line-chart')).toEqual([]);
    });
  });

  describe('first depth', () => {
    it('draws both charts straight away, without waiting 15 s', () => {
      render(<PointPointIndex />);

      setDepth(3);

      expect(chartData('line-chart')).toEqual([
        { group: QUEUE, date: expect.any(String), value: 3 },
      ]);
      expect(chartData('bar-chart')).toEqual([
        { group: QUEUE, key: QUEUE, value: 3 },
      ]);
      expect(screen.queryByText('No data')).not.toBeInTheDocument();
    });

    it('turns a depth sent as text into a number', () => {
      render(<PointPointIndex />);

      setDepth('7' as unknown as number);

      expect(chartData('bar-chart')[0].value).toBe(7);
    });

    it('ignores a send or a consume until the next poll reports the depth', () => {
      render(<PointPointIndex />);
      setDepth(2);

      act(() => useStore.setState({ localDepths: { [QUEUE_NODE_ID]: 5 } }));

      expect(chartData('bar-chart')[0].value).toBe(2);
    });
  });

  describe('15 s interval', () => {
    it('adds a point to the line chart for the next tick', () => {
      render(<PointPointIndex />);
      setDepth(3);

      tick(TICK_MS);

      const line = chartData('line-chart');
      expect(line).toHaveLength(2);
      expect(line.map((e: { value: number }) => e.value)).toEqual([3, 3]);
      expect(new Date(line[1].date).getTime()).toBeGreaterThan(
        new Date(line[0].date).getTime()
      );
    });

    it('overwrites the point inside the same tick: the latest value wins', () => {
      render(<PointPointIndex />);
      setDepth(3);
      tick(3000);
      setDepth(8);

      expect(chartData('line-chart')).toHaveLength(1);
      expect(chartData('line-chart')[0].value).toBe(8);
      expect(chartData('bar-chart')).toEqual([
        { group: QUEUE, key: QUEUE, value: 8 },
      ]);
    });

    it('does not add a point before 15 s have passed', () => {
      render(<PointPointIndex />);
      setDepth(3);

      tick(TICK_MS - 1);

      expect(chartData('line-chart')).toHaveLength(1);
    });

    it('keeps only the last 30 ticks', () => {
      render(<PointPointIndex />);
      setDepth(3);

      for (let i = 0; i < MAX_POINTS + 5; i++) tick(TICK_MS);

      expect(chartData('line-chart')).toHaveLength(MAX_POINTS);
    });
  });

  describe('max depth line', () => {
    it('is hidden while the queue is below 80% of its max depth', () => {
      render(<PointPointIndex />);
      setMaxDepth(100);

      setDepth(79);

      expect(screen.getByTestId('line-chart')).toHaveAttribute(
        'data-threshold',
        ''
      );
      expect(screen.getByTestId('bar-chart')).toHaveAttribute(
        'data-threshold',
        ''
      );
      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    it('appears on both charts with an alert at 80% of the max depth', () => {
      render(<PointPointIndex />);
      setMaxDepth(100);

      setDepth(85);

      expect(screen.getByTestId('line-chart')).toHaveAttribute(
        'data-threshold',
        '100'
      );
      expect(screen.getByTestId('bar-chart')).toHaveAttribute(
        'data-threshold',
        '100'
      );
      expect(screen.getByRole('status')).toHaveTextContent(
        `${QUEUE} is at 85% of max depth (85 / 100)`
      );
    });

    it('stays for 3 ticks after the depth drops, then goes', () => {
      render(<PointPointIndex />);
      setMaxDepth(100);
      setDepth(90);
      setDepth(10);

      expect(screen.getByRole('status')).toBeEmptyDOMElement();
      for (let i = 0; i < HOLD_TICKS - 1; i++) {
        tick(TICK_MS);
        expect(screen.getByTestId('line-chart')).toHaveAttribute(
          'data-threshold',
          '100'
        );
      }

      tick(TICK_MS);

      expect(screen.getByTestId('line-chart')).toHaveAttribute(
        'data-threshold',
        ''
      );
    });
  });

  describe('queue removed from the canvas', () => {
    it('drops its bar and its line', () => {
      render(<PointPointIndex />);
      setDepth(3);

      act(() => useStore.getState().onDeleteNode(QUEUE_NODE_ID, true));
      tick(TICK_MS);

      expect(chartData('bar-chart')).toEqual([]);
      expect(chartData('line-chart')).toEqual([]);
    });
  });

  it('stops the interval when it is unmounted', () => {
    const { unmount } = render(<PointPointIndex />);
    setDepth(3);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
