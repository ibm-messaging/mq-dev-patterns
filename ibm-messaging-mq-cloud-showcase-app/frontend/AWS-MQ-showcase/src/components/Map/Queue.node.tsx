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

import { useCallback, useEffect, useRef, useState, memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import { Popover, PopoverContent } from '@carbon/react';
import {
  CheckmarkFilled,
  Close,
  IbmMq,
  Information,
} from '@carbon/react/icons';
import useP2PStore from '../MQPatterns/PointToPoint/store';
import useRRStore from '../MQPatterns/RequestResponse/store';
import NodeCard from './NodeCard';
import QueueVisualizer from './QueueVisualizer';
import { HANDLE_COLORS, QUEUE_COLORS } from '../../utils/colors';
import type { QueueFlowNode, P2PStoreState, RRStoreState } from '../../types';

const FALLBACK_MAX_DEPTH = 5000;

type QueueStoreSlice = Pick<P2PStoreState | RRStoreState, 'onDeleteNode'> & {
  localDepth: number | undefined;
  polledDepth: number;
  maxDepth: number;
};

function useQueueStore(id: string, queueName: string): QueueStoreSlice {
  const p2pHasNode = useP2PStore((state) =>
    state.nodes.some((n) => n.id === id)
  );

  const p2pDeleteMe = useP2PStore((state) => state.onDeleteNode);
  const p2pLocalDepth = useP2PStore((state) => state.localDepths?.[id]);
  const p2pPolledDepth = useP2PStore((state) => state.nodeDepths?.[id]);
  const p2pMaxDepth = useP2PStore(
    (state) => state.queueData.find((q) => q.name === queueName)?.maxDepth
  );

  const rrDeleteMe = useRRStore((state) => state.onDeleteNode);
  const rrLocalDepth = useRRStore((state) => state.localDepths?.[id]);
  const rrPolledDepth = useRRStore((state) => state.nodeDepths?.[id]);
  const rrMaxDepth = useRRStore(
    (state) => state.queueData.find((q) => q.name === queueName)?.maxDepth
  );

  return p2pHasNode
    ? {
        onDeleteNode: p2pDeleteMe,
        localDepth: p2pLocalDepth,
        polledDepth: p2pPolledDepth ?? 0,
        maxDepth: p2pMaxDepth ?? FALLBACK_MAX_DEPTH,
      }
    : {
        onDeleteNode: rrDeleteMe,
        localDepth: rrLocalDepth,
        polledDepth: rrPolledDepth ?? 0,
        maxDepth: rrMaxDepth ?? FALLBACK_MAX_DEPTH,
      };
}

const QueueNode = ({ id, data, isConnectable }: NodeProps<QueueFlowNode>) => {
  const {
    onDeleteNode: deleteMe,
    localDepth,
    polledDepth: currentDepth,
    maxDepth,
  } = useQueueStore(id, data.queueName);

  const displayDepth = localDepth !== undefined ? localDepth : currentDepth;
  const [landCount, setLandCount] = useState(0);
  const seenLandRef = useRef(0);
  const seenDrainRef = useRef(0);

  const [everLanded, setEverLanded] = useState(() => (data.landCount || 0) > 0);
  const [infoOpen, setInfoOpen] = useState(false);
  const userDismissedRef = useRef(false);

  useEffect(() => {
    const delta = (data.landCount || 0) - seenLandRef.current;
    if (delta > 0) {
      seenLandRef.current += delta;
      setLandCount((prev) => prev + delta);
      setEverLanded(true);
      if (!userDismissedRef.current) {
        setInfoOpen(true);
      }
    }
  }, [data.landCount]);

  useEffect(() => {
    const delta = (data.drainCount || 0) - seenDrainRef.current;
    if (delta > 0) {
      seenDrainRef.current += delta;
      setInfoOpen(false);
      setEverLanded(false);
      userDismissedRef.current = false;
    }
  }, [data.drainCount]);

  const isTmpQueue =
    !!data.isReplyQueue || data.queueName.includes('APP.REPLIES');

  useEffect(() => {
    if (displayDepth === 0 && everLanded) {
      setInfoOpen(false);
      setEverLanded(false);
      userDismissedRef.current = false;
    }
  }, [displayDepth, everLanded]);

  const handleInfoToggle = useCallback(() => {
    setInfoOpen((prev) => {
      if (prev) userDismissedRef.current = true;
      else userDismissedRef.current = false;
      return !prev;
    });
  }, []);

  const handles = isTmpQueue ? (
    <>
      <Handle
        type="target"
        position={Position.Right}
        style={{ background: HANDLE_COLORS.CONSUMER_IDLE }}
        isConnectable={isConnectable}
      />
      <Handle
        type="source"
        position={Position.Left}
        style={{ background: HANDLE_COLORS.CONSUMER_IDLE }}
        isConnectable={isConnectable}
      />
    </>
  ) : (
    <>
      <Handle
        type="target"
        position={Position.Left}
        style={{ background: HANDLE_COLORS.PRODUCER_IDLE }}
        isConnectable={isConnectable}
      />
      <Handle
        type="source"
        position={Position.Right}
        style={{ background: HANDLE_COLORS.CONSUMER_IDLE }}
        isConnectable={isConnectable}
      />
    </>
  );

  const fillPct = Math.min((displayDepth / maxDepth) * 100, 100);
  const label = isTmpQueue ? 'Reply Queue' : 'Queue';
  const hasMessages = everLanded || displayDepth > 0;

  const infoAction = hasMessages ? (
    <Popover
      open={infoOpen}
      align="top"
      highContrast
      onRequestClose={() => {
        userDismissedRef.current = true;
        setInfoOpen(false);
      }}
      className="queue-node__info-popover">
      <button
        className="queue-node__info-btn"
        aria-label="Messages waiting in queue"
        aria-expanded={infoOpen}
        onClick={handleInfoToggle}>
        <Information size={18} />
      </button>
      <PopoverContent className="queue-node__info-popover-content">
        <div className="queue-node__info-popover-header">
          <p className="queue-node__info-title">Messages waiting in queue</p>
          <button
            className="queue-node__info-close"
            aria-label="Close"
            onClick={() => {
              userDismissedRef.current = true;
              setInfoOpen(false);
            }}>
            <Close size={16} />
          </button>
        </div>
        <p className="queue-node__info-body">
          There {(displayDepth || landCount) !== 1 ? 'are' : 'is'}{' '}
          <strong>{displayDepth || landCount}</strong> message
          {(displayDepth || landCount) !== 1 ? 's' : ''} waiting in{' '}
          <strong>{data.queueName}</strong>. Messages persist on the queue
          manager until a consuming application receives them — you can browse
          them in the IBM MQ Console if you are logged in.
        </p>
      </PopoverContent>
    </Popover>
  ) : null;

  return (
    <NodeCard
      headerBg={QUEUE_COLORS.HEADER}
      headerBorderColor={QUEUE_COLORS.HEADER}
      icon={<IbmMq size={20} />}
      iconColor={QUEUE_COLORS.ICON}
      title={label}
      titleColor={QUEUE_COLORS.ICON}
      headerAction={infoAction}
      onDelete={() => deleteMe(id, true)}
      className={isTmpQueue ? 'blob' : 'queue-node'}>
      {handles}
      <div className="queue-node__body">
        <QueueVisualizer
          depth={currentDepth}
          vizDepth={displayDepth}
          size={64}
          landCount={landCount}
        />

        <div className="queue-node__stats">
          <p className="queue-node__type-label">{label.toUpperCase()}</p>
          <p className="queue-node__name">{data.queueName}</p>
          <div className="queue-node__bar-wrap">
            <div className="queue-node__bar-track">
              <div
                className="queue-node__bar-fill"
                style={{ width: `${fillPct}%` }}
              />
            </div>
            <p className="queue-node__depth">
              {displayDepth} / {maxDepth} msgs
            </p>
          </div>
        </div>
      </div>
      <div
        className="node-card__count-footer"
        style={{ margin: '0 -12px -12px', justifyContent: 'space-between' }}>
        <span>
          Max depth:&nbsp;<strong>{maxDepth}</strong>
        </span>
        <span className="queue-node__footer-status">
          <CheckmarkFilled size={14} className="queue-node__status-icon" />
          Active
        </span>
      </div>
    </NodeCard>
  );
};

export default memo(QueueNode);
