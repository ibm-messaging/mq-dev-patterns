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

import { useState, useEffect, useMemo, useRef } from 'react';
import { Grid, Column } from '@carbon/react';
import SubscribersLineChart from './SubscribersLineChart';
import './index.scss';
import Flow from './map';
import useStore from './store';
import { buildTopicSnapshot } from './chartData';
import { writeTick } from '../shared/chartData';
import type { DepthSeriesEntry } from '../../../types';

const TICK_MS = 15000;

interface PubSubProps {
  isActive?: boolean;
}

const PubSub = ({ isActive = true }: PubSubProps) => {
  const nodes = useStore((state) => state.nodes);

  const snapshot = useMemo(() => buildTopicSnapshot(nodes), [nodes]);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const [series, setSeries] = useState<DepthSeriesEntry[]>([]);
  const tickRef = useRef<Date | null>(null);

  useEffect(() => {
    if (!isActive) return;
    const initialTick = new Date();
    tickRef.current = initialTick;
    setSeries((prev) => writeTick(prev, snapshotRef.current, initialTick));

    const interval = setInterval(() => {
      const nextTick = new Date();
      tickRef.current = nextTick;
      setSeries((prev) => writeTick(prev, snapshotRef.current, nextTick));
    }, TICK_MS);

    return () => clearInterval(interval);
  }, [isActive]);

  return (
    <Grid condensed>
      <Column md={8} lg={16} sm={4} className="landing-page__tab-content">
        <div className="flow-container">
          <Flow />
        </div>

        {isActive && (
          <Grid className="chartSection">
            <Column lg={16} md={8} sm={4}>
              <SubscribersLineChart data={series} />
            </Column>
          </Grid>
        )}
      </Column>
    </Grid>
  );
};

export default PubSub;
