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

// Tests SubscribersLineChart (PubSub/SubscribersLineChart.tsx). It checks that the chart
// renders an empty state overlay when data is empty, passes the expected TIME and Subscribers
// axes, scales the domain, and sets the ruler tooltip. The charts library is mocked.

import { render, screen } from '@testing-library/react';
import SubscribersLineChart from './SubscribersLineChart';

const charts = vi.hoisted(() => ({ line: vi.fn() }));

vi.mock('@carbon/charts-react', () => ({
  LineChart: (props: unknown) => {
    charts.line(props);
    return <div data-testid="line-chart" />;
  },
}));

describe('SubscribersLineChart', () => {
  afterEach(() => vi.clearAllMocks());

  it('renders a No data overlay when data is empty', () => {
    render(<SubscribersLineChart data={[]} />);

    expect(screen.getByTestId('line-chart')).toBeInTheDocument();
    expect(screen.getByText('No data')).toBeInTheDocument();
  });

  it('passes the data and axes to the line chart', () => {
    const data = [{ group: 'tickets/classic', date: new Date(1), value: 2 }];

    render(<SubscribersLineChart data={data} />);

    expect(screen.getByTestId('line-chart')).toBeInTheDocument();
    expect(screen.queryByText('No data')).not.toBeInTheDocument();

    const { data: received, options } = charts.line.mock.calls[0][0];
    expect(received).toBe(data);
    expect(options.title).toBe('Subscribers per topic over time');
    expect(options.axes.bottom).toMatchObject({
      title: 'Time',
      mapsTo: 'date',
      scaleType: 'time',
    });
    expect(options.axes.left).toMatchObject({
      mapsTo: 'value',
      title: 'Subscribers',
      scaleType: 'linear',
    });
  });

  it('enables the ruler tooltip and disables showTotal', () => {
    render(
      <SubscribersLineChart
        data={[{ group: 'tickets/classic', date: new Date(1), value: 1 }]}
      />
    );

    const { options } = charts.line.mock.calls[0][0];
    expect(options.tooltip).toMatchObject({
      alwaysShowRulerTooltip: true,
      showTotal: false,
    });
  });

  it('fixes the axis domain to 0..10 while all values are zero', () => {
    render(
      <SubscribersLineChart
        data={[{ group: 'tickets/classic', date: new Date(1), value: 0 }]}
      />
    );

    const { options } = charts.line.mock.calls[0][0];
    expect(options.axes.left.domain).toEqual([0, 10]);
  });

  it('uses whole-number ticks once any value is positive', () => {
    render(
      <SubscribersLineChart
        data={[{ group: 'tickets/classic', date: new Date(1), value: 2 }]}
      />
    );

    const { options } = charts.line.mock.calls[0][0];
    expect(options.axes.left.domain).toEqual([0, 3]);
    expect(options.axes.left.ticks.values).toEqual([0, 1, 2, 3]);
  });
});
