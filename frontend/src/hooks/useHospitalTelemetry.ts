import { useState, useEffect, useRef, useCallback } from 'react';
import type { HospitalTelemetryUpdate } from '../types';
import { fetchHospitalTelemetry, toggleSimulationEngine, getSimulationEngineStatus } from '../services/api';

export interface UseHospitalTelemetryReturn {
  telemetry: Record<string, HospitalTelemetryUpdate>;
  isConnected: boolean;
  lastUpdated: Date | null;
  reconnectAttempts: number;
  isSimulating: boolean;
  toggleSimulation: (enabled?: boolean) => Promise<void>;
  refreshTelemetry: () => Promise<void>;
}

export function useHospitalTelemetry(): UseHospitalTelemetryReturn {
  const [telemetry, setTelemetry] = useState<Record<string, HospitalTelemetryUpdate>>({});
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [reconnectAttempts, setReconnectAttempts] = useState<number>(0);
  const [isSimulating, setIsSimulating] = useState<boolean>(true);
  
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<any>(null);
  const pollingIntervalRef = useRef<any>(null);
  const isMountedRef = useRef<boolean>(true);

  // Initial load via REST
  const refreshTelemetry = useCallback(async () => {
    try {
      const data = await fetchHospitalTelemetry();
      if (isMountedRef.current && Object.keys(data).length > 0) {
        setTelemetry(prev => ({ ...prev, ...data }));
        setLastUpdated(new Date());
      }
    } catch (err) {
      console.warn('Error refreshing hospital telemetry:', err);
    }
  }, []);

  // Check engine status
  const checkStatus = useCallback(async () => {
    try {
      const status = await getSimulationEngineStatus();
      if (isMountedRef.current) {
        setIsSimulating(status.simulation_active);
      }
    } catch {
      // Ignore
    }
  }, []);

  const toggleSimulation = useCallback(async (enabled?: boolean) => {
    try {
      const target = enabled !== undefined ? enabled : !isSimulating;
      await toggleSimulationEngine(target);
      if (isMountedRef.current) {
        setIsSimulating(target);
      }
    } catch (err) {
      console.error('Failed to toggle simulation:', err);
    }
  }, [isSimulating]);

  useEffect(() => {
    isMountedRef.current = true;
    refreshTelemetry();
    checkStatus();

    function connectWs() {
      if (!isMountedRef.current) return;

      const isDev = window.location.port === '5173' || window.location.port === '3000';
      const wsHost = isDev ? 'localhost:8000' : window.location.host;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${wsHost}/ws/telemetry`;

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!isMountedRef.current) return;
          setIsConnected(true);
          setReconnectAttempts(0);
          console.log('[EdgeGuard Telemetry WS] Connected to live hospital telemetry stream');
        };

        ws.onmessage = (event) => {
          if (!isMountedRef.current) return;
          try {
            const msg = JSON.parse(event.data);
            if (msg.hospitals && Array.isArray(msg.hospitals)) {
              const mapUpdates: Record<string, HospitalTelemetryUpdate> = {};
              msg.hospitals.forEach((h: any) => {
                const hid = h.hospital_id || h.id;
                if (hid) mapUpdates[hid] = h;
              });
              setTelemetry(prev => ({ ...prev, ...mapUpdates }));
              setLastUpdated(new Date());
            } else if (msg.type === 'INITIAL_SNAPSHOT' && msg.data) {
              setTelemetry(prev => ({ ...prev, ...msg.data }));
              setLastUpdated(new Date());
            } else if (msg.type === 'HOSPITAL_TELEMETRY_UPDATE' && msg.data) {
              const update: HospitalTelemetryUpdate = msg.data;
              const hid = update.hospital_id || (update as any).id;
              if (hid) {
                setTelemetry(prev => ({
                  ...prev,
                  [hid]: update
                }));
                setLastUpdated(new Date());
              }
            } else if (msg.type === 'DISPATCH_EVENT' && msg.data) {
              const { hospital_id, available_ambulances, occupied_general_beds } = msg.data;
              setTelemetry(prev => {
                if (!prev[hospital_id]) return prev;
                return {
                  ...prev,
                  [hospital_id]: {
                    ...prev[hospital_id],
                    available_ambulances: available_ambulances ?? prev[hospital_id].available_ambulances,
                    occupied_general_beds: occupied_general_beds ?? prev[hospital_id].occupied_general_beds,
                    last_updated: new Date().toISOString()
                  }
                };
              });
              setLastUpdated(new Date());
            }
          } catch (e) {
            console.error('[EdgeGuard Telemetry WS] Parse error:', e);
          }
        };

        ws.onclose = () => {
          if (!isMountedRef.current) return;
          setIsConnected(false);
          setReconnectAttempts(prev => prev + 1);
          // Auto-reconnect with 3.5s jitter
          reconnectTimeoutRef.current = setTimeout(connectWs, 3500);
        };

        ws.onerror = () => {
          if (!isMountedRef.current) return;
          setIsConnected(false);
          try { ws.close(); } catch {}
        };
      } catch (err) {
        if (!isMountedRef.current) return;
        setIsConnected(false);
        setReconnectAttempts(prev => prev + 1);
        reconnectTimeoutRef.current = setTimeout(connectWs, 5000);
      }
    }

    connectWs();

    // Fallback polling every 12 seconds in case WebSocket is disconnected or in proxy environment
    pollingIntervalRef.current = setInterval(() => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        refreshTelemetry();
      }
    }, 12000);

    return () => {
      isMountedRef.current = false;
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.onerror = null;
        wsRef.current.close();
      }
    };
  }, [refreshTelemetry, checkStatus]);

  return {
    telemetry,
    isConnected,
    lastUpdated,
    reconnectAttempts,
    isSimulating,
    toggleSimulation,
    refreshTelemetry
  };
}
