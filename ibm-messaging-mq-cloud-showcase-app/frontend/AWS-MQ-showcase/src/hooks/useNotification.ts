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

import { create } from 'zustand';

export type NotificationKind = 'success' | 'error' | 'info' | 'warning';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  subtitle?: string;
}

interface NotificationState {
  notifications: AppNotification[];
  notify: (
    kind: NotificationKind,
    title: string,
    subtitle?: string
  ) => string | null;
  dismiss: (id: string) => void;
}

const useNotification = create<NotificationState>((set) => ({
  notifications: [],

  notify(kind, title, subtitle) {
    let newId: string | null = null;
    set((s) => {
      if (s.notifications.some((n) => n.kind === kind && n.title === title)) {
        return s;
      }
      const id = `${Date.now()}-${Math.random()}`;
      newId = id;
      setTimeout(
        () =>
          set((prev) => ({
            notifications: prev.notifications.filter((n) => n.id !== id),
          })),
        5000
      );
      return {
        notifications: [...s.notifications, { id, kind, title, subtitle }],
      };
    });
    return newId;
  },

  dismiss(id) {
    set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) }));
  },
}));

export default useNotification;
