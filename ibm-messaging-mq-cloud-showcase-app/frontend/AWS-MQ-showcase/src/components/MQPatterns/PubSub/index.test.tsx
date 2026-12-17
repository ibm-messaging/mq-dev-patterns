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

// Tests the publish-subscribe page (PubSub/index.tsx). It checks that the page
// shows the canvas. It checks that the chart of subscribers per topic is drawn
// when the page loads, bounded to 30 ticks, and responds to tab-active lifecycle.
// The canvas and the charts library are mocked.

import { act, render, screen } from '@testing-library/react';
import PubSubIndex from './index';
import useStore from './store';
import { MAX_POINTS } from '../shared/chartData';

vi.mock('./map', () => ({ default: () => <div data-testid="flow" /> }));

vi.mock('@carbon/charts-react', () => ({
  LineChart: ({ data }: { data: unknown }) => (
    <div data-testid="line-chart">{JSON.stringify(data)}</div>
  ),
}));

const chartData = () =>
  JSON.parse(screen.getByTestId('line-chart').textContent ?? '[]');

const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('PubSub index', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useStore.setState(useStore.getInitialState(), true);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the flow', () => {
    render(<PubSubIndex />);

    expect(screen.getByTestId('flow')).toBeInTheDocument();
  });

  describe('on mount', () => {
    it('draws the number of subscribers per topic straight away', () => {
      render(<PubSubIndex />);

      const data = chartData();
      expect(data).toHaveLength(3);
      expect(
        data.map((d: { group: string; value: number }) => [d.group, d.value])
      ).toEqual([
        ['tickets/classic', 2],
        ['tickets/VIP', 1],
        ['tickets/#', 1],
      ]);
    });

    it('draws an empty chart frame when the canvas has no topic', () => {
      useStore.setState({ nodes: [], edges: [] });

      render(<PubSubIndex />);

      expect(chartData()).toEqual([]);
    });
  });

  describe('tab visibility (isActive lifecycle)', () => {
    it('does not render the chart into the DOM when isActive is false', () => {
      render(<PubSubIndex isActive={false} />);

      expect(screen.queryByTestId('line-chart')).not.toBeInTheDocument();
      expect(screen.getByTestId('flow')).toBeInTheDocument();
    });

    it('does not start an interval while isActive is false', () => {
      render(<PubSubIndex isActive={false} />);

      expect(vi.getTimerCount()).toBe(0);
    });

    it('mounts chart and starts interval when isActive becomes true', () => {
      const { rerender } = render(<PubSubIndex isActive={false} />);
      expect(screen.queryByTestId('line-chart')).not.toBeInTheDocument();

      rerender(<PubSubIndex isActive={true} />);
      expect(screen.getByTestId('line-chart')).toBeInTheDocument();
      expect(chartData()).toHaveLength(3);
      expect(vi.getTimerCount()).toBe(1);
    });
  });

  describe('15 s interval', () => {
    it('does not fire before 15 s have passed', () => {
      render(<PubSubIndex />);
      act(() => useStore.getState().onDeleteNode('4'));

      tick(14999);

      expect(chartData()[0].value).toBe(2);
    });

    // Deleting subscriber '4' leaves the classic topic with 1 subscriber, not 2.
    it('reads the subscribers of the topics again on tick', () => {
      render(<PubSubIndex />);
      act(() => useStore.getState().onDeleteNode('4'));

      tick(15000);

      const classicPoints = chartData().filter(
        (e: { group: string }) => e.group === 'tickets/classic'
      );
      expect(classicPoints).toHaveLength(2);
      expect(classicPoints[1].value).toBe(1);
    });

    it('adds a new time step on every tick', () => {
      render(<PubSubIndex />);

      tick(15000);
      tick(15000);

      const dates = chartData().map((e: { date: string }) => e.date);
      expect([...new Set(dates)]).toHaveLength(3);
    });

    it('removes series for topics deleted from the canvas', () => {
      render(<PubSubIndex />);
      // Node '2' is the topic 'tickets/classic'
      act(() => useStore.getState().onDeleteNode('2', true));

      tick(15000);

      const groups = chartData().map((e: { group: string }) => e.group);
      expect(groups).not.toContain('tickets/classic');
    });

    it('bounds history to the last 30 ticks (MAX_POINTS)', () => {
      render(<PubSubIndex />);

      for (let i = 0; i < MAX_POINTS + 10; i++) {
        tick(15000);
      }

      const dates = chartData().map((e: { date: string }) => e.date);
      expect([...new Set(dates)]).toHaveLength(MAX_POINTS);
    });
  });

  it('stops the interval when it is unmounted', () => {
    const { unmount } = render(<PubSubIndex />);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
