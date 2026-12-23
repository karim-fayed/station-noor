
import { useState, useEffect, useCallback } from 'react';
import { neuroFractalService } from '@/services/neuroFractalService';

interface NeuroState {
  coherence: number;
  resonance: number;
  stability: number;
  fractalDimension: number;
  quantumEntanglement: number;
  timestamp: number;
}

interface NeuroMetrics {
  coherence: number;
  resonance: number;
  fractalDimension: number;
  efficiency: number;
  coherenceTrend: number;
  resonanceTrend: number;
  fractalTrend: number;
  efficiencyTrend: number;
}

export const useNeuroFractal = () => {
  const [neuroState, setNeuroState] = useState<NeuroState | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [metrics, setMetrics] = useState<NeuroMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Connect to NeuroFractal system
  const connect = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      await neuroFractalService.connect();
      setIsConnected(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Disconnect from NeuroFractal system
  const disconnect = useCallback(async () => {
    try {
      await neuroFractalService.disconnect();
      setIsConnected(false);
      setNeuroState(null);
      setMetrics(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Disconnection failed');
    }
  }, []);

  // Get current neuro state
  const getNeuroState = useCallback(async () => {
    if (!isConnected) return;

    try {
      const state = await neuroFractalService.getNeuroState();
      setNeuroState(state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get neuro state');
    }
  }, [isConnected]);

  // Get metrics
  const getMetrics = useCallback(async () => {
    if (!isConnected) return;

    try {
      const metricsData = await neuroFractalService.getMetrics();
      setMetrics(metricsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get metrics');
    }
  }, [isConnected]);

  // Optimize parameters
  const optimizeParameters = useCallback(async () => {
    if (!isConnected) return;

    try {
      setIsLoading(true);
      await neuroFractalService.optimizeParameters();
      // Refresh state and metrics after optimization
      await Promise.all([getNeuroState(), getMetrics()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Optimization failed');
    } finally {
      setIsLoading(false);
    }
  }, [isConnected, getNeuroState, getMetrics]);

  // Send neuro command
  const sendNeuroCommand = useCallback(async (command: string, parameters: any = {}) => {
    if (!isConnected) return;

    try {
      const result = await neuroFractalService.sendCommand(command, parameters);
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Command failed');
      throw err;
    }
  }, [isConnected]);

  // Auto-update neuro state
  useEffect(() => {
    if (!isConnected) return;

    const interval = setInterval(() => {
      getNeuroState();
    }, 5000); // Update every 5 seconds

    return () => clearInterval(interval);
  }, [isConnected, getNeuroState]);

  // Auto-update metrics
  useEffect(() => {
    if (!isConnected) return;

    const interval = setInterval(() => {
      getMetrics();
    }, 10000); // Update every 10 seconds

    return () => clearInterval(interval);
  }, [isConnected, getMetrics]);

  return {
    neuroState,
    isConnected,
    metrics,
    isLoading,
    error,
    connect,
    disconnect,
    getNeuroState,
    getMetrics,
    optimizeParameters,
    sendNeuroCommand
  };
};
