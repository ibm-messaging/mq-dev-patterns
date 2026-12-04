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

// Tests DepthLineChart and DepthBarChart: empty state, axes, tooltip, 0..10
// axis when empty and the max depth line. The charts library is mocked.

import { render, screen } from '@testing-library/react';
import DepthLineChart, { formatTime } from './DepthLineChart';
import DepthBarChart from './DepthBarChart';

const charts = vi.hoisted(() => ({ line: vi.fn(), bar: vi.fn() }));

vi.mock('@carbon/charts-react', () => ({
  LineChart: (props: unknown) => {
    charts.line(props);
    return <div data-testid="line-chart" />;
  },
  GroupedBarChart: (props: unknown) => {
    charts.bar(props);
    return <div data-testid="bar-chart" />;
  },
}));

describe('PointToPoint charts', () => {
  afterEach(() => vi.clearAllMocks());

  describe('DepthLineChart (line)', () => {
    it('still renders the chart and says "No data" without data', () => {
      render(<DepthLineChart data={[]} threshold={null} />);

      expect(screen.getByTestId('line-chart')).toBeInTheDocument();
      expect(screen.getByText('No data')).toBeInTheDocument();
    });

    it('does not say "No data" when there is data', () => {
      const date = new Date(1000);
      render(
        <DepthLineChart
          data={[{ group: 'Q', date, value: 1 }]}
          threshold={null}
        />
      );

      expect(screen.queryByText('No data')).not.toBeInTheDocument();
    });

    it('formats x-axis ticks as HH:MM:SS only', () => {
      expect(formatTime(new Date(2026, 11, 1, 14, 0, 38, 301))).toBe(
        '14:00:38'
      );
      expect(formatTime(new Date(2026, 11, 1, 9, 5, 7).getTime())).toBe(
        '09:05:07'
      );
    });

    it('gives the axis a 0..10 range while every depth is 0', () => {
      const zero = [{ group: 'Q', date: new Date(1000), value: 0 }];
      render(<DepthLineChart data={zero} threshold={null} />);

      expect(charts.line.mock.calls[0][0].options.axes.left.domain).toEqual([
        0, 10,
      ]);
    });

    it('lets the axis scale by itself when a depth is above 0', () => {
      const data = [{ group: 'Q', date: new Date(1000), value: 4 }];
      render(<DepthLineChart data={data} threshold={null} />);

      expect(
        charts.line.mock.calls[0][0].options.axes.left.domain
      ).toBeUndefined();
    });

    it('shows every queue at the hovered time in the tooltip', () => {
      render(<DepthLineChart data={[]} threshold={null} />);

      const { options } = charts.line.mock.calls[0][0];
      expect(options.tooltip.alwaysShowRulerTooltip).toBe(true);
      expect(options.tooltip.showTotal).toBe(false);
    });

    it('passes the data and a time axis to the line chart', () => {
      const data = [{ group: 'DEV.QUEUE.1', date: new Date(1000), value: 3 }];

      render(<DepthLineChart data={data} threshold={null} />);

      const { data: received, options } = charts.line.mock.calls[0][0];
      expect(received).toBe(data);
      expect(options.axes.bottom).toMatchObject({
        mapsTo: 'date',
        scaleType: 'time',
      });
      expect(options.axes.left).toMatchObject({ mapsTo: 'value' });
    });

    it('draws no max depth line and no legend entry without a threshold', () => {
      render(<DepthLineChart data={[]} threshold={null} />);

      const { options } = charts.line.mock.calls[0][0];
      expect(options.axes.left.thresholds).toEqual([]);
      expect(options.legend.additionalItems).toEqual([]);
    });

    it('draws the max depth line and a legend entry with a threshold', () => {
      render(<DepthLineChart data={[]} threshold={900} />);

      const { options } = charts.line.mock.calls[0][0];
      expect(options.axes.left.thresholds[0]).toMatchObject({
        value: 900,
        label: 'Max depth',
      });
      expect(options.legend.additionalItems[0]).toMatchObject({
        name: 'Max depth',
      });
    });
  });

  describe('DepthBarChart (bar)', () => {
    it('still renders the chart and says "No data" without data', () => {
      render(<DepthBarChart data={[]} threshold={null} />);

      expect(screen.getByTestId('bar-chart')).toBeInTheDocument();
      expect(screen.getByText('No data')).toBeInTheDocument();
    });

    it('gives the axis a 0..10 range while every depth is 0', () => {
      const zero = [{ group: 'Q', key: 'Q', value: 0 }];
      render(<DepthBarChart data={zero} threshold={null} />);

      expect(charts.bar.mock.calls[0][0].options.axes.left.domain).toEqual([
        0, 10,
      ]);
    });

    it('lets the axis scale by itself when a depth is above 0', () => {
      const data = [{ group: 'Q', key: 'Q', value: 4 }];
      render(<DepthBarChart data={data} threshold={null} />);

      expect(
        charts.bar.mock.calls[0][0].options.axes.left.domain
      ).toBeUndefined();
    });

    it('passes the data and the axes to the bar chart', () => {
      const data = [{ group: 'Q', key: 'Q', value: 3 }];

      render(<DepthBarChart data={data} threshold={null} />);

      expect(screen.queryByText('No data')).not.toBeInTheDocument();
      const { data: received, options } = charts.bar.mock.calls[0][0];
      expect(received).toBe(data);
      expect(options.axes.bottom).toMatchObject({ mapsTo: 'key' });
      expect(options.axes.left).toMatchObject({ mapsTo: 'value' });
    });

    it('draws the max depth line only with a threshold', () => {
      const data = [{ group: 'Q', key: 'Q', value: 0 }];

      const { rerender } = render(
        <DepthBarChart data={data} threshold={null} />
      );
      expect(charts.bar.mock.calls[0][0].options.axes.left.thresholds).toEqual(
        []
      );

      rerender(<DepthBarChart data={data} threshold={900} />);
      const { options } =
        charts.bar.mock.calls[charts.bar.mock.calls.length - 1][0];
      expect(options.axes.left.thresholds[0]).toMatchObject({
        value: 900,
        label: 'Max depth',
      });
    });
  });
});
