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

import { useCallback, useEffect, useRef, useState } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import { TextInput } from '@carbon/react';
import APIAdapter from '../../adapters/API.adapter';
import useStore from '../MQPatterns/PubSub/store';
import NodeCard from './NodeCard';
import AppIcon from './AppIcon';
import useNotification from '../../hooks/useNotification';
import { SUBSCRIBER_COLORS, HANDLE_COLORS } from '../../utils/colors';
import type { ConsumerFlowNode, SubMessage } from '../../types';

const SubscriberNode = ({ id, data }: NodeProps<ConsumerFlowNode>) => {
  const adapterRef = useRef(new APIAdapter());
  const notify = useNotification((s) => s.notify);
  const animateConnection = useStore(
    (state) => state.changeEdgeAnimationFromNodeId
  );
  const subscriberReceived = useStore((state) => state.subscriberReceived);
  const _deleteMe = useStore((state) => state.onDeleteNode);
  const _deleteEdgeDueToFailingSub = useStore(
    (state) => state.deleteEdgeFromNode
  );

  const [lastMessage, setLastMessage] = useState<SubMessage | undefined>(
    undefined
  );
  const [sessionCount, setSessionCount] = useState(0);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [animationState, setAnimationState] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const isFetchingRef = useRef(false);
  const isSubscribingRef = useRef(false);
  const hasToastedSubscribeRef = useRef(false);

  const isSubscribedRef = useRef(isSubscribed);
  useEffect(() => {
    isSubscribedRef.current = isSubscribed;
  }, [isSubscribed]);

  const connectedQueueRef = useRef(data.connectedQueue);
  useEffect(() => {
    connectedQueueRef.current = data.connectedQueue;
  }, [data.connectedQueue]);

  const pollOnce = useCallback(async () => {
    if (isFetchingRef.current) return;
    if (!isSubscribedRef.current || !connectedQueueRef.current) return;
    isFetchingRef.current = true;
    try {
      const _lastMessages = await adapterRef.current.getForSubFromAppId(
        id,
        connectedQueueRef.current
      );

      if (_lastMessages !== undefined) {
        if (_lastMessages === -1) {
          setIsSubscribed(true);
          notify('success', 'Subscribed successfully');
        } else {
          setAnimationState(true);
          animateConnection(id, true);
          subscriberReceived(id);
          setLastMessage(_lastMessages);
          setSessionCount((prev) => prev + 1);
        }
      }
    } catch (e) {
      console.log(e);
    } finally {
      isFetchingRef.current = false;
    }
  }, [id, animateConnection, subscriberReceived, notify]);

  useEffect(() => {
    if (!data.connectedQueue || !isSubscribed) return;
    const interval = setInterval(pollOnce, 2000);
    return () => clearInterval(interval);
  }, [isSubscribed, data.connectedQueue, pollOnce]);

  useEffect(() => {
    if (animationState) {
      const t = setTimeout(() => {
        animateConnection(id, false);
        setAnimationState(false);
      }, 1000);
      return () => clearTimeout(t);
    }
  }, [animationState]);

  useEffect(() => {
    if (isSubscribed && !hasToastedSubscribeRef.current) {
      hasToastedSubscribeRef.current = true;
      notify('success', 'Subscribed successfully');
    }
  }, [isSubscribed]);

  useEffect(() => {
    if (data.connectedQueue && data.subscriptionState !== 2) {
      subscribe();
    } else if (!data.connectedQueue || data.subscriptionState === 2) {
      if (isSubscribed) unsub();
      else setIsSubscribed(false);
    }
  }, [data.connectedQueue, data.subscriptionState]);

  const unsub = () => {
    isSubscribingRef.current = false;
    hasToastedSubscribeRef.current = false;
    adapterRef.current
      .unsubscribe(id)
      .then(() => {
        setIsSubscribed(false);
      })
      .catch(() => {
        setIsSubscribed(false);
        notify('error', 'Error on unsubscribing');
      });
  };

  const subscribe = () => {
    if (isSubscribingRef.current) return;
    isSubscribingRef.current = true;
    adapterRef.current
      .subscribe(id, data.connectedQueue)
      .then(() => {
        setIsSubscribed(true);
      })
      .catch(() => {
        isSubscribingRef.current = false;
        _deleteEdgeDueToFailingSub(id);
        setIsSubscribed(false);
        notify('error', 'Error on subscribing');
      });
  };

  const deleteMe = () => {
    unsub();
    _deleteMe(id);
  };

  return (
    <NodeCard
      headerBg={
        isSubscribed
          ? SUBSCRIBER_COLORS.HEADER_BG_SUBSCRIBED
          : SUBSCRIBER_COLORS.HEADER_BG
      }
      headerBorderColor={SUBSCRIBER_COLORS.HEADER_BORDER}
      icon={<AppIcon size={20} />}
      title="Subscriber"
      onDelete={deleteMe}>
      <Handle
        type="target"
        position={Position.Left}
        style={{
          zIndex: 200,
          backgroundColor: data.connectedQueue
            ? HANDLE_COLORS.CONNECTED
            : HANDLE_COLORS.CONSUMER_IDLE,
        }}
        isConnectable={!data.connectedQueue}
      />

      {/* Name field */}
      <TextInput
        ref={nameRef}
        id={`subscriber-name-${id}`}
        size="sm"
        labelText="Name"
        defaultValue={data.label || 'Subscriber'}
      />

      <span className="node-card__section-label">
        Last notification received
      </span>

      <div className="node-card__msg-grid">
        <span className="node-card__msg-label">Title</span>
        <span className="node-card__msg-value">
          {lastMessage?.Title ?? '—'}
        </span>

        <span className="node-card__msg-label">Message</span>
        <span className="node-card__msg-value">
          {lastMessage?.Message ?? '—'}
        </span>

        <span className="node-card__msg-label">Date</span>
        <span className="node-card__msg-value">{lastMessage?.Date ?? '—'}</span>
      </div>

      <div>
        {isSubscribed && data.connectedQueue ? (
          <span className="node-card__sub-badge">
            Subscribed to: {data.connectedQueue}
          </span>
        ) : (
          <span className="node-card__sub-badge node-card__sub-badge--empty">
            —
          </span>
        )}
      </div>

      <div
        className="node-card__count-footer"
        style={{ margin: '0 -12px -12px' }}>
        Notifications received:&nbsp;<strong>{sessionCount}</strong>
      </div>
    </NodeCard>
  );
};

export default SubscriberNode;
