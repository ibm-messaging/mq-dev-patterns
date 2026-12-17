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

import { ToastNotification } from '@carbon/react';
import useNotification from '../hooks/useNotification';
import './NotificationRegion.scss';

const NotificationRegion = () => {
  const { notifications, dismiss } = useNotification();

  if (notifications.length === 0) return null;

  return (
    <div
      className="notification-region"
      role="region"
      aria-label="Notifications">
      {notifications.map((n) => (
        <ToastNotification
          key={n.id}
          kind={n.kind}
          title={n.title}
          subtitle={n.subtitle}
          onClose={() => dismiss(n.id)}
          onCloseButtonClick={() => dismiss(n.id)}
          timeout={5000}
        />
      ))}
    </div>
  );
};

export default NotificationRegion;
