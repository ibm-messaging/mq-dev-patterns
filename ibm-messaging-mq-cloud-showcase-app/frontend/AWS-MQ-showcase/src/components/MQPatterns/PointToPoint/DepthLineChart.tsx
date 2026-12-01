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
import { LegendItemType, ScaleTypes } from '@carbon/charts';
import type { LineChartOptions } from '@carbon/charts';
import '@carbon/charts/styles.css';
import { CHART_COLORS } from '../../../utils/colors';
import type { DepthSeriesEntry } from '../../../types';
import { emptyAxisDomain } from './chartData';

interface DepthLineChartProps {
  data: DepthSeriesEntry[];
  threshold: number | null;
}

const pad = (n: number) => String(n).padStart(2, '0');

export const formatTime = (tick: number | Date): string => {
  const d = new Date(tick);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const buildOptions = (
  threshold: number | null,
  domain: [number, number] | undefined
): LineChartOptions => ({
  title: 'Queue depth over time',
  axes: {
    bottom: {
      title: 'Time',
      mapsTo: 'date',
      scaleType: ScaleTypes.TIME,
      ticks: { formatter: formatTime },
    },
    left: {
      mapsTo: 'value',
      title: 'Queues depth',
      scaleType: ScaleTypes.LINEAR,
      ...(domain && { domain }),
      thresholds:
        threshold === null
          ? []
          : [
              {
                value: threshold,
                label: 'Max depth',
                fillColor: CHART_COLORS.THRESHOLD,
              },
            ],
    },
  },
  legend: {
    additionalItems:
      threshold === null
        ? []
        : [
            {
              type: LegendItemType.LINE,
              name: 'Max depth',
              stroke: CHART_COLORS.THRESHOLD,
            },
          ],
  },
  tooltip: { alwaysShowRulerTooltip: true, showTotal: false },
  curve: 'curveMonotoneX',
  height: '400px',
});

const DepthLineChart = ({ data, threshold }: DepthLineChartProps) => {
  const domain = emptyAxisDomain(data.map((e) => e.value));
  return (
    <div className="chartFrame">
      <LineChart
        // Remount: Carbon would keep the fixed domain once data arrives.
        key={domain ? 'empty' : 'data'}
        data={data}
        options={buildOptions(threshold, domain)}
      />
      {!data.length && <p className="chartEmpty">No data</p>}
    </div>
  );
};

export default DepthLineChart;
