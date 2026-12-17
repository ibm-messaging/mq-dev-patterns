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
import DepthLineChart from './DepthLineChart';
import DepthBarChart from './DepthBarChart';
import './index.scss';
import Flow from './map';
import useStore from './store';
import useQueueDepthPoller from '../../../hooks/useQueueDepthPoller';
import {
  HOLD_TICKS,
  buildSnapshot,
  findNearLimit,
  highestMaxDepth,
  toBarData,
} from './chartData';
import { writeTick } from '../shared/chartData';
import type { DepthSeriesEntry } from '../../../types';

const TICK_MS = 15000;

const PointPointIndex = () => {
  useQueueDepthPoller(useStore);

  const nodes = useStore((state) => state.nodes);
  const nodeDepths = useStore((state) => state.nodeDepths);
  const queueData = useStore((state) => state.queueData);

  const snapshot = useMemo(
    () => buildSnapshot(nodes, nodeDepths, queueData),
    [nodes, nodeDepths, queueData]
  );

  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const [series, setSeries] = useState<DepthSeriesEntry[]>([]);

  const tickRef = useRef<Date | null>(null);

  useEffect(() => {
    if (!snapshot.length && !tickRef.current) return;
    tickRef.current ??= new Date();
    const tick = tickRef.current;
    setSeries((prev) => writeTick(prev, snapshot, tick));
  }, [snapshot]);

  const alert = useMemo(() => findNearLimit(snapshot), [snapshot]);
  const [threshold, setThreshold] = useState<number | null>(null);
  const holdRef = useRef(0);

  useEffect(() => {
    if (!alert) return;
    holdRef.current = HOLD_TICKS;
    setThreshold(highestMaxDepth(snapshot));
  }, [alert, snapshot]);

  useEffect(() => {
    const interval = setInterval(() => {
      const tick = new Date();
      tickRef.current = tick;
      setSeries((prev) => writeTick(prev, snapshotRef.current, tick));
      if (!findNearLimit(snapshotRef.current)) {
        holdRef.current -= 1;
        if (holdRef.current <= 0) setThreshold(null);
      }
    }, TICK_MS);
    return () => clearInterval(interval);
  }, []);

  const barData = useMemo(() => toBarData(snapshot), [snapshot]);

  return (
    <Grid condensed>
      <Column md={8} lg={16} sm={4}>
        <div className="flow-container">
          <Flow />
        </div>

        <Grid className="chartSection">
          <Column lg={16} md={8} sm={4}>
            <p role="status" className="chartAlert">
              {alert
                ? `${alert.name} is at ${alert.percent}% of max depth (${alert.depth} / ${alert.maxDepth})`
                : ''}
            </p>
          </Column>
          <Column lg={8} md={8} sm={4}>
            <DepthLineChart data={series} threshold={threshold} />
          </Column>
          <Column lg={8} md={8} sm={4}>
            <DepthBarChart data={barData} threshold={threshold} />
          </Column>
        </Grid>
      </Column>
    </Grid>
  );
};

export default PointPointIndex;
