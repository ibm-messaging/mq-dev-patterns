/**
 * Copyright 2022, 2026 IBM Corp.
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

import { LineChart } from '@carbon/charts-react';
import { ScaleTypes } from '@carbon/charts';
import type { LineChartOptions } from '@carbon/charts';
import '@carbon/charts/styles.css';
import type { DepthSeriesEntry } from '../../../types';
import {
  emptyAxisDomain,
  formatTime,
  wholeNumberAxis,
} from '../shared/chartData';
import type { WholeNumberAxis } from '../shared/chartData';

interface SubscribersLineChartProps {
  data: DepthSeriesEntry[];
}

const buildOptions = (
  domain: [number, number] | undefined,
  axis: WholeNumberAxis | undefined
): LineChartOptions => ({
  title: 'Subscribers per topic over time',
  axes: {
    bottom: {
      title: 'Time',
      mapsTo: 'date',
      scaleType: ScaleTypes.TIME,
      ticks: { formatter: formatTime },
    },
    left: {
      mapsTo: 'value',
      title: 'Subscribers',
      scaleType: ScaleTypes.LINEAR,
      ...(domain && { domain }),
      // Subscribers are whole numbers, so no 0.5 ticks.
      ...(axis && { domain: axis.domain, ticks: { values: axis.ticks } }),
    },
  },
  tooltip: { alwaysShowRulerTooltip: true, showTotal: false },
  curve: 'curveMonotoneX',
  height: '400px',
});

const SubscribersLineChart = ({ data }: SubscribersLineChartProps) => {
  const values = data.map((e) => e.value);
  const domain = emptyAxisDomain(values);
  const axis = wholeNumberAxis(values);
  return (
    <div className="chartFrame">
      <LineChart
        key={domain ? 'empty' : 'data'}
        data={data}
        options={buildOptions(domain, axis)}
      />
      {!data.length && <p className="chartEmpty">No data</p>}
    </div>
  );
};

export default SubscribersLineChart;
