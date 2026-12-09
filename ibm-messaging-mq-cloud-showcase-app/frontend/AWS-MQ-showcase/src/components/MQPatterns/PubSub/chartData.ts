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

import { isQueueNode } from '../../Map/utils';
import type { TickSnapshot } from '../shared/chartData';
import type { MQFlowNode } from '../../../types';

// One entry per topic on the canvas. depth is its number of subscribers.
export function buildTopicSnapshot(nodes: MQFlowNode[]): TickSnapshot[] {
  return nodes.filter(isQueueNode).map(({ data }) => ({
    name: data.queueName,
    depth: nodes.filter(
      (node) =>
        node.data.role === 'Consumer' &&
        node.data.connectedQueue === data.queueName
    ).length,
  }));
}
