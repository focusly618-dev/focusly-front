import React, { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState } from '@/redux/store';
import { API_BASE_URL } from '@/config/env.config';
import {
  refreshQueries,
  requestCalendarSync,
  TASK_QUERIES,
  WORKSPACE_QUERIES,
} from '@/api/refreshQueries';
import i18n from '@/i18n';
import { notify } from '@/utils';
import { RealTimeContext } from './RealTimeContext';
import { showTaskReminder, type TaskUpcomingEvent } from './taskReminder';
import { disablePush, enablePush } from '@/services/pushNotifications';

export const RealTimeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const userId = user?.id;
  const [socket, setSocket] = useState<Socket | null>(null);
  // Read when a reminder arrives, so switching it in Settings doesn't
  // reconnect the socket.
  const remindersOnRef = useRef(user?.pushEnabled !== false);
  useEffect(() => {
    remindersOnRef.current = user?.pushEnabled !== false;
  }, [user?.pushEnabled]);

  // Reminders with Focusly closed (web push) follow the same switch. On
  // every start, so the server always has this device for whoever is
  // signed in; enablePush does nothing until notifications are allowed.
  const remindersOn = user?.pushEnabled !== false;
  useEffect(() => {
    if (!userId) return;
    if (remindersOn) void enablePush();
    else void disablePush();
  }, [userId, remindersOn]);

  useEffect(() => {
    if (!userId) {
      return;
    }

    let socketUrl = API_BASE_URL;
    if (!socketUrl) {
      socketUrl = window.location.origin;
    }

    console.log('[REALTIME] Connecting WebSocket to URL:', socketUrl);

    const newSocket = io(`${socketUrl}/realtime`, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
    });

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSocket(newSocket);

    newSocket.on('connect', () => {
      console.log(
        '[REALTIME] Connected to server successfully. Socket ID:',
        newSocket.id,
      );
    });

    newSocket.on('disconnect', (reason) => {
      console.log('[REALTIME] Socket disconnected. Reason:', reason);
    });

    newSocket.on('connect_error', (error) => {
      console.error('[REALTIME] Connection error:', error.message || error);
    });

    newSocket.on('schedule_updated', (data) => {
      console.log('[REALTIME] Received schedule_updated event:', data);

      // The lists on screen and the Google Calendar events. When this tab
      // made the change, it refreshed them already: skipped then.
      refreshQueries([...TASK_QUERIES, ...WORKSPACE_QUERIES], {
        fromServer: true,
      }).catch((err) => {
        console.error('[REALTIME] Failed to refetch queries via Apollo:', err);
      });
      requestCalendarSync(dispatch, { fromServer: true });
    });

    newSocket.on('task_upcoming', (data: TaskUpcomingEvent) => {
      console.log('[REALTIME] Received task_upcoming event:', data);
      if (!remindersOnRef.current) {
        console.log('[REALTIME] Notification ignored due to user settings');
        return;
      }
      showTaskReminder(data);
    });

    // The task is saved in Focusly but Google Calendar didn't take the
    // change: say so instead of letting both calendars drift apart quietly.
    // One fixed id, so a batch of failures shows a single warning.
    newSocket.on('google_sync_failed', () => {
      notify.warning({
        id: 'google-sync-failed',
        title: i18n.t('errors.googleCalendarSyncTitle'),
        description: i18n.t('errors.googleSyncFailed'),
      });
    });

    // ── Workflow: Automatización TODO ─────────────────────────────────────────
    // Se dispara cuando el backend detecta un "TODO:" en el workspace guardado
    // y crea tareas automáticamente.
    // Muestra un toast informativo y refresca la lista de tareas.
    newSocket.on(
      'automation_triggered',
      (data: {
        workspaceId: string;
        tasksCreated: { taskId: string; taskTitle: string }[];
        count: number;
      }) => {
        console.log('[REALTIME] Automation triggered:', data);

        if (data.count === 0) return;

        const taskNames = data.tasksCreated
          .map((t) => `• ${t.taskTitle}`)
          .join('\n');

        notify.success({
          title: `⚡ ${data.count === 1 ? '1 tarea creada' : `${data.count} tareas creadas`} automáticamente`,
          description: taskNames,
          duration: 6000,
        });

        // Refrescar la lista de tareas para que aparezcan las nuevas (son
        // tareas nuevas del servidor, no un eco de un cambio de esta pestaña).
        refreshQueries(TASK_QUERIES).catch((err) => {
          console.error(
            '[REALTIME] Failed to refetch tasks after automation:',
            err,
          );
        });
      },
    );
    // ──────────────────────────────────────────────────────────────────────────

    return () => {
      newSocket.disconnect();
      setSocket(null);
      console.log('[REALTIME] Cleaned up socket connection');
    };
  }, [userId, dispatch]);

  return (
    <RealTimeContext.Provider value={socket}>
      {children}
    </RealTimeContext.Provider>
  );
};
