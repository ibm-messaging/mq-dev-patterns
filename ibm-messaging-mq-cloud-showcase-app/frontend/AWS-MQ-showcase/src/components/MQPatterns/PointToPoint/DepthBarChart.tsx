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

import { GroupedBarChart } from '@carbon/charts-react';
import { ScaleTypes } from '@carbon/charts';
import type { BarChartOptions } from '@carbon/charts';
import '@carbon/charts/styles.css';
import { CHART_COLORS } from '../../../utils/colors';
import type { BarChartEntry } from '../../../types';
import { emptyAxisDomain } from '../shared/chartData';

interface DepthBarChartProps {
  data: BarChartEntry[];
  threshold: number | null;
}

const buildOptions = (
  threshold: number | null,
  domain: [number, number] | undefined
): BarChartOptions => ({
  title: 'Current queue depth',
  axes: {
    left: {
      mapsTo: 'value',
      title: 'Queues depth',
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
    bottom: {
      scaleType: ScaleTypes.LABELS,
      mapsTo: 'key',
      title: 'Queues',
    },
  },
  height: '400px',
});

const DepthBarChart = ({ data, threshold }: DepthBarChartProps) => {
  const domain = emptyAxisDomain(data.map((e) => e.value));
  return (
    <div className="chartFrame">
      <GroupedBarChart
        // Remount: Carbon would keep the fixed domain once data arrives.
        key={domain ? 'empty' : 'data'}
        data={data}
        options={buildOptions(threshold, domain)}
      />
      {!data.length && <p className="chartEmpty">No data</p>}
    </div>
  );
};

export default DepthBarChart;
