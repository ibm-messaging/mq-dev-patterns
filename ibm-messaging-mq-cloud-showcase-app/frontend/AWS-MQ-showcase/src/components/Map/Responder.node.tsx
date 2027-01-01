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

import { useEffect, useState } from 'react';
import { Button, Toggle, TextInput } from '@carbon/react';
import { Send, CheckmarkFilled, SubtractAlt } from '@carbon/react/icons';
import { Handle, Position } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import APIAdapter from '../../adapters/API.adapter';
import useStore from '../MQPatterns/RequestResponse/store';
import NodeCard from './NodeCard';
import AppIcon from './AppIcon';
import useNotification from '../../hooks/useNotification';
import Cookies from 'js-cookie';
import {
  NODE_HEADER_COLORS,
  HANDLE_COLORS,
  QUEUE_COLORS,
} from '../../utils/colors';
import type { ConsumerFlowNode, DynGetResult } from '../../types';

const {
  HEADER_BG_ACTIVE,
  HEADER_BORDER_ACTIVE,
  HEADER_BG_IDLE,
  HEADER_BORDER_IDLE,
} = NODE_HEADER_COLORS;

const ResponderNode = ({ id, data }: NodeProps<ConsumerFlowNode>) => {
  const notify = useNotification((s) => s.notify);
  const adapter = new APIAdapter();
  const _onClick = useStore((state) => state.onClick);
  const deleteMe = useStore((state) => state.onDeleteNode);
  const drainMessageFromQueue = useStore(
    (state) => state.drainMessageFromQueue
  );
  const _drawTmpConnection = useStore((state) => state.drawTmpConnection);
  const _animateTmpConnection = useStore((state) => state.animateTmpConnection);
  const _deleteTmpConnection = useStore(
    (state) => state.deleteEdgeFromConnection
  );

  const [name, setName] = useState(data.label);
  const [lastMessage, setLastMessage] = useState<
    DynGetResult['message'] | undefined
  >(undefined);
  const [sessionCount, setSessionCount] = useState(0);
  const [getNext, setGetNext] = useState(true);
  const [responseMessage, setResponseMessage] = useState('');
  const [replyQueue, setReplyQueue] = useState<string | undefined>(undefined);
  const [defaultInitQueue, setDefaultInitQueue] = useState<string | undefined>(
    undefined
  );
  const [sessionID, setSessionID] = useState<string | undefined>(undefined);

  useEffect(() => {
    const _sessionID = Cookies.get('sessionID');
    setSessionID(_sessionID);
    setDefaultInitQueue(data.connectedQueue);
  }, []);

  useEffect(() => {
    if (data.isActive && defaultInitQueue) {
      const interval = setInterval(async () => {
        if (getNext) {
          try {
            setGetNext(false);
            const _lastMessages = await adapter.getDyn(
              1,
              defaultInitQueue,
              sessionID ?? '',
              'DYNREP'
            );
            setGetNext(true);
            if (_lastMessages && typeof _lastMessages !== 'string') {
              drainMessageFromQueue(id);
              _onClick(id);
              setLastMessage(_lastMessages.message);
              const _replyQueue = _lastMessages.replyQueue;
              setReplyQueue(_replyQueue);
              if (_replyQueue) {
                _drawTmpConnection(_replyQueue, id, true);
                notify('success', 'Message received! It is time to reply!');
              }
              setSessionCount((s) => s + 1);
            }
          } catch (e) {
            console.log(e);
          }
        }
      }, 1800);
      return () => clearInterval(interval);
    }
  });

  const onSendResponse = () => {
    _animateTmpConnection(replyQueue!, id);
    adapter
      .dynPut(responseMessage, 1, replyQueue!, 'DYNREP', id)
      .then(() => {
        _deleteTmpConnection(replyQueue!, id);
        setReplyQueue(undefined);
        setLastMessage(undefined);
        setResponseMessage('');
        notify('success', 'Your response has been sent!');
      })
      .catch(() => {
        notify('error', 'Error on sending your response.');
      });
  };

  const StatusIcon = data.isActive ? (
    <CheckmarkFilled size={14} className="queue-node__status-icon" />
  ) : (
    <SubtractAlt size={14} style={{ color: QUEUE_COLORS.IDLE_ICON }} />
  );

  const headerToggle = (
    <Toggle
      id={`responder-toggle-${id}`}
      size="sm"
      hideLabel
      labelA="Off"
      labelB="On"
      disabled={!defaultInitQueue}
      toggled={data.isActive}
      onToggle={() => _onClick(id)}
    />
  );

  return (
    <NodeCard
      headerBg={data.isActive ? HEADER_BG_ACTIVE : HEADER_BG_IDLE}
      headerBorderColor={
        data.isActive ? HEADER_BORDER_ACTIVE : HEADER_BORDER_IDLE
      }
      icon={<AppIcon size={20} />}
      title="Responder app"
      headerAction={headerToggle}
      onDelete={() => deleteMe(id)}
      className="responder-app">
      <Handle
        type="target"
        position={Position.Left}
        style={{
          zIndex: 200,
          backgroundColor: defaultInitQueue
            ? HANDLE_COLORS.CONNECTED
            : HANDLE_COLORS.CONSUMER_IDLE,
        }}
        isConnectable={!defaultInitQueue}
      />
      <Handle
        type="source"
        position={Position.Left}
        style={{
          zIndex: 200,
          backgroundColor: defaultInitQueue
            ? HANDLE_COLORS.CONNECTED
            : HANDLE_COLORS.CONSUMER_IDLE,
        }}
        isConnectable={!defaultInitQueue}
      />

      <TextInput
        id={`responder-name-${id}`}
        size="sm"
        labelText="Application name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />

      <div className="node-card__stats">
        <div className="node-card__stat-row">
          <span className="node-card__stat-label">Status</span>
          <span className="node-card__stat-value--with-icon">
            {StatusIcon}
            {data.isActive ? 'Listening' : 'Idle'}
          </span>
        </div>
        <div className="node-card__stat-row">
          <span className="node-card__stat-label">Transactions</span>
          <span className="node-card__stat-value">{sessionCount}</span>
        </div>
        <div className="node-card__stat-row">
          <span className="node-card__stat-label">Last message</span>
          <span className="node-card__stat-value">
            {lastMessage?.Message ?? '—'}
          </span>
        </div>
        <div className="node-card__stat-row">
          <span className="node-card__stat-label">Reply queue</span>
          <span className="node-card__stat-value">{replyQueue ?? '—'}</span>
        </div>
      </div>

      <hr className="node-card__divider" />

      <TextInput
        id={`responder-reply-${id}`}
        labelText="Reply message"
        placeholder="Write your response here"
        value={responseMessage}
        size="sm"
        onChange={(e) => setResponseMessage(e.target.value)}
      />

      <Button
        renderIcon={(props) => <Send size={20} {...props} />}
        size="lg"
        kind="primary"
        style={{ width: '100%' }}
        disabled={!replyQueue}
        onClick={onSendResponse}>
        Send reply
      </Button>
    </NodeCard>
  );
};

export default ResponderNode;
