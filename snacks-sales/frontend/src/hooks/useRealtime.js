import { useEffect, useRef, useState } from 'react';

export function useRealtime(onEvent) {
  const [connected, setConnected] = useState(false);
  const [activeUsers, setActiveUsers] = useState(1);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    let ws;
    let reconnectTimer;
    let closed = false;

    function connect() {
      const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const url = `${protocol}://${window.location.host}/ws`;
      ws = new WebSocket(url);

      ws.onopen = () => setConnected(true);
      ws.onclose = () => {
        setConnected(false);
        if (!closed) {
          reconnectTimer = setTimeout(connect, 2000);
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'CONNECTED') {
            setActiveUsers(msg.payload?.activeUsers || 1);
          } else if (msg.type === 'ACTIVE_USERS') {
            setActiveUsers(msg.payload?.count || 1);
          } else {
            onEventRef.current?.(msg);
          }
        } catch (err) {
          console.error('WS parse error:', err);
        }
      };
    }

    connect();
    return () => {
      closed = true;
      clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  return { connected, activeUsers };
}
