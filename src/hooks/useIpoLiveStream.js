import { useEffect, useRef, useState } from 'react';
import { HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr';
import { getSignalRHubUrl } from '../services/ipoService';
import { getAuthToken, subscribeAuthChange } from '../utils/authStorage';

const HUB_URL = getSignalRHubUrl();

/**
 * Connects to ASP.NET Core SignalR (/hubs/ipo-live) with exponential backoff
 * and automatic REST polling fallback whenever WebSockets are unavailable.
 */
export function useIpoLiveStream({
  ipoId = null,
  onSubscriptionUpdated = null,
  onSyncHealthChanged = null,
  onFallbackPoll = null,
  fallbackIntervalMs = 60000,
} = {}) {
  const [connectionState, setConnectionState] = useState('connecting');
  const [hasToken, setHasToken] = useState(() => Boolean(getAuthToken()));
  const subCallbackRef = useRef(onSubscriptionUpdated);
  const healthCallbackRef = useRef(onSyncHealthChanged);
  const fallbackCallbackRef = useRef(onFallbackPoll);

  useEffect(() => subscribeAuthChange(({ token }) => {
    setHasToken(Boolean(token));
  }), []);

  useEffect(() => {
    subCallbackRef.current = onSubscriptionUpdated;
  }, [onSubscriptionUpdated]);

  useEffect(() => {
    healthCallbackRef.current = onSyncHealthChanged;
  }, [onSyncHealthChanged]);

  useEffect(() => {
    fallbackCallbackRef.current = onFallbackPoll;
  }, [onFallbackPoll]);

  useEffect(() => {
    let active = true;
    let pollTimer = null;

    const startFallbackPolling = () => {
      if (pollTimer !== null || !fallbackCallbackRef.current) return;
      pollTimer = window.setInterval(() => {
        if (active && fallbackCallbackRef.current) {
          fallbackCallbackRef.current();
        }
      }, fallbackIntervalMs);
    };

    const stopFallbackPolling = () => {
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    if (!hasToken || !getAuthToken()) {
      setConnectionState('fallback-polling');
      return undefined;
    }

    const connection = new HubConnectionBuilder()
      .withUrl(HUB_URL, {
        accessTokenFactory: () => getAuthToken() || '',
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(LogLevel.Warning)
      .build();

    connection.on('SubscriptionUpdated', (payload) => {
      if (active && subCallbackRef.current) {
        subCallbackRef.current(payload);
      }
    });

    connection.on('SyncHealthChanged', (health) => {
      if (active && healthCallbackRef.current) {
        healthCallbackRef.current(health);
      }
    });

    connection.onreconnecting(() => {
      if (!active) return;
      setConnectionState('reconnecting');
      startFallbackPolling();
    });

    connection.onreconnected(async () => {
      if (!active) return;
      setConnectionState('connected');
      stopFallbackPolling();
      if (ipoId && connection.state === HubConnectionState.Connected) {
        try {
          await connection.invoke('JoinIpoGroup', String(ipoId));
        } catch {
          // ignore group join error after reconnect
        }
      }
    });

    connection.onclose(() => {
      if (!active) return;
      setConnectionState('fallback-polling');
      startFallbackPolling();
    });

    async function connect() {
      try {
        await connection.start();
        if (!active) return;
        setConnectionState('connected');
        stopFallbackPolling();
        if (ipoId) {
          await connection.invoke('JoinIpoGroup', String(ipoId));
        }
      } catch {
        if (!active) return;
        setConnectionState('fallback-polling');
        startFallbackPolling();
      }
    }

    connect();

    return () => {
      active = false;
      stopFallbackPolling();
      if (ipoId && connection.state === HubConnectionState.Connected) {
        connection.invoke('LeaveIpoGroup', String(ipoId)).catch(() => {});
      }
      connection.stop().catch(() => {});
    };
  }, [ipoId, fallbackIntervalMs, hasToken]);

  return { connectionState };
}
