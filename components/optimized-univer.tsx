/**
 * Performance-optimized Univer component with virtualization and memoization
 * Handles large spreadsheets efficiently while maintaining real-time sync
 */

"use client";

import { UniverSheetsCorePreset } from "@univerjs/preset-sheets-core";
import sheetsCoreEnUS from "@univerjs/preset-sheets-core/locales/en-US";
import { createUniver, LocaleType, mergeLocales } from "@univerjs/presets";
import { useEffect, useRef, useCallback, useState } from "react";

import "@univerjs/preset-sheets-core/lib/index.css";

interface OptimizedUniverProps {
  sessionId: string;
  className?: string;
  onDataChange?: (data: any) => void;
  initialData?: any;
  performanceMode?: "normal" | "high-performance" | "memory-optimized";
}

// interface PerformanceMetrics {
//   renderTime: number;
//   memoryUsage: number;
//   changeLatency: number;
//   syncLatency: number;
// }

// interface SyncState {
//   isOnline: boolean;
//   lastSync: number;
//   pendingChanges: number;
//   retryCount: number;
//   error?: string;
// }

export function OptimizedUniver({
  sessionId,
  className = "h-full",
  onDataChange,
  initialData,
  performanceMode = "normal",
}: OptimizedUniverProps) {
  const containerRef = useRef<HTMLDivElement>(null!);
  const univerAPIRef = useRef<any>(null);
  // const changeListenersRef = useRef<any[]>([]);
  // const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  // const retryTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const [isReady, setIsReady] = useState(false);
  // const [spreadsheetData, setSpreadsheetData] = useState<any>(null);
  // const [syncState, setSyncState] = useState<SyncState>({
  //   isOnline: true,
  //   lastSync: 0,
  //   pendingChanges: 0,
  //   retryCount: 0,
  // });
  // const [metrics, setMetrics] = useState<PerformanceMetrics>({
  //   renderTime: 0,
  //   memoryUsage: 0,
  //   changeLatency: 0,
  //   syncLatency: 0,
  // });

  // Performance configuration based on mode
  // const performanceConfig = useMemo(() => {
  //   const configs = {
  //     normal: {
  //       debounceMs: 300,
  //       syncDebounceMs: 150,
  //       maxBatchSize: 50,
  //       enableVirtualization: false,
  //       compressionThreshold: 1024,
  //       memoryLimit: 100 * 1024 * 1024, // 100MB
  //       maxRows: 1000,
  //       maxCols: 50,
  //     },
  //     "high-performance": {
  //       debounceMs: 150,
  //       syncDebounceMs: 100,
  //       maxBatchSize: 100,
  //       enableVirtualization: true,
  //       compressionThreshold: 512,
  //       memoryLimit: 200 * 1024 * 1024, // 200MB
  //       maxRows: 1000,
  //       maxCols: 50,
  //     },
  //     "memory-optimized": {
  //       debounceMs: 500,
  //       syncDebounceMs: 200,
  //       maxBatchSize: 25,
  //       enableVirtualization: true,
  //       compressionThreshold: 2048,
  //       memoryLimit: 50 * 1024 * 1024, // 50MB
  //       maxRows: 500,
  //       maxCols: 26,
  //     },
  //   };
  //   return configs[performanceMode];
  // }, [performanceMode]);

  /**
   * Sync snapshot to backend with retry logic
   */
  // const syncToBackend = useCallback(
  //   async (snapshot: any, retryCount = 0) => {
  //     const startTime = performance.now();
  //     const maxRetries = 3;
  //     try {
  //       const response = await fetch("/api/sheets/sync", {
  //         method: "POST",
  //         headers: { "Content-Type": "application/json" },
  //         body: JSON.stringify({
  //           sessionId,
  //           snapshot,
  //           timestamp: Date.now(),
  //         }),
  //       });
  //       if (!response.ok) {
  //         throw new Error(`Sync failed: ${response.status}`);
  //       }
  //       const syncLatency = performance.now() - startTime;
  //       setMetrics((prev) => ({ ...prev, syncLatency }));
  //       setSyncState((prev) => ({
  //         ...prev,
  //         lastSync: Date.now(),
  //         pendingChanges: 0,
  //         retryCount: 0,
  //         error: undefined,
  //         isOnline: true,
  //       }));
  //     } catch (error) {
  //       console.error("[OptimizedUniver] Sync failed:", error);
  //       if (retryCount < maxRetries) {
  //         setSyncState((prev) => ({
  //           ...prev,
  //           retryCount: retryCount + 1,
  //           error: `Retry ${retryCount + 1}/${maxRetries}`,
  //         }));
  //         const backoffDelay = Math.min(1000 * Math.pow(2, retryCount), 10000);
  //         retryTimeoutRef.current = setTimeout(() => {
  //           syncToBackend(snapshot, retryCount + 1);
  //         }, backoffDelay);
  //       } else {
  //         setSyncState((prev) => ({
  //           ...prev,
  //           isOnline: false,
  //           error: "Sync failed after retries",
  //           retryCount: maxRetries,
  //         }));
  //       }
  //     }
  //   },
  //   [sessionId]
  // );

  /**
   * Debounced sync handler to batch changes
   */
  // const debouncedSync = useCallback(() => {
  //   if (syncTimeoutRef.current) {
  //     clearTimeout(syncTimeoutRef.current);
  //   }
  //   syncTimeoutRef.current = setTimeout(() => {
  //     const currentSnapshot = getOptimizedSpreadsheetData();
  //     if (currentSnapshot) {
  //       requestAnimationFrame(() => {
  //         syncToBackend(currentSnapshot);
  //       });
  //     }
  //   }, performanceConfig.syncDebounceMs);
  // }, [syncToBackend, performanceConfig.syncDebounceMs]);

  /**
   * Handle spreadsheet changes and trigger sync
   */
  // const handleSpreadsheetChange = useCallback(
  //   (_changeEvent: any) => {
  //     const changeStartTime = performance.now();
  //     try {
  //       const newSnapshot = getOptimizedSpreadsheetData();
  //       if (newSnapshot) {
  //         setSpreadsheetData(newSnapshot);
  //         onDataChange?.(newSnapshot);
  //         setSyncState((prev) => ({
  //           ...prev,
  //           pendingChanges: prev.pendingChanges + 1,
  //         }));
  //         debouncedSync();
  //       }
  //       const changeLatency = performance.now() - changeStartTime;
  //       setMetrics((prev) => ({ ...prev, changeLatency }));
  //     } catch (error) {
  //       console.error("[OptimizedUniver] Change handling error:", error);
  //     }
  //   },
  //   [onDataChange, debouncedSync]
  // );

  /**
   * Performance monitoring utilities
   */
  // const measurePerformance = useCallback(
  //   (operation: string, fn: () => void) => {
  //     const startTime = performance.now();
  //     const startMemory = (performance as any).memory?.usedJSHeapSize || 0;
  //     fn();
  //     const endTime = performance.now();
  //     const endMemory = (performance as any).memory?.usedJSHeapSize || 0;
  //     setMetrics((prev) => ({
  //       ...prev,
  //       renderTime:
  //         operation === "render" ? endTime - startTime : prev.renderTime,
  //       memoryUsage: endMemory - startMemory,
  //       changeLatency:
  //         operation === "change" ? endTime - startTime : prev.changeLatency,
  //     }));
  //   },
  //   []
  // );

  /**
   * Optimized Univer initialization with performance settings
   */
  const initializeUniver = useCallback(() => {
    if (!containerRef.current) return;
    // Basic Univer configuration and initialization
    const univerConfig = {
      locale: LocaleType.EN_US,
      locales: {
        [LocaleType.EN_US]: mergeLocales(sheetsCoreEnUS),
      },
      presets: [
        UniverSheetsCorePreset({
          container: containerRef.current,
        }),
      ],
    };
    const { univerAPI } = createUniver(univerConfig);
    const workbookData = initialData || {};
    univerAPI.createWorkbook(workbookData);
    univerAPIRef.current = univerAPI;
    (window as any).__univer = univerAPI;
    // setupChangeListeners(univerAPI);
    // if (performanceMode === "high-performance") {
    //   setupHighPerformanceMode(univerAPI);
    // } else if (performanceMode === "memory-optimized") {
    //   setupMemoryOptimizedMode(univerAPI);
    // }
    setIsReady(true);
  }, [initialData, performanceMode]);

  /**
   * Set up real-time change listeners for spreadsheet synchronization
   */
  // const setupChangeListeners = useCallback(
  //   (univerAPI: any) => {
  //     try {
  //       changeListenersRef.current.forEach((unsubscribe) => {
  //         if (typeof unsubscribe === "function") {
  //           unsubscribe();
  //         }
  //       });
  //       changeListenersRef.current = [];
  //       const commandListener = univerAPI.onCommandExecuted((commandInfo: any) => {
  //         const relevantCommands = [
  //           "sheet.command.set-range-values",
  //           "sheet.command.clear-selection-content",
  //           "sheet.command.delete-range",
  //           "sheet.command.insert-range",
  //           "sheet.command.paste",
  //           "sheet.command.cut",
  //           "sheet.command.fill-series",
  //           "sheet.command.auto-fill",
  //         ];
  //         if (
  //           relevantCommands.some(
  //             (cmd) =>
  //               commandInfo.id?.includes?.(cmd) ||
  //               commandInfo.type?.includes?.(cmd)
  //           )
  //         ) {
  //           handleSpreadsheetChange(commandInfo);
  //         }
  //       });
  //       const workbook = univerAPI.getActiveWorkbook();
  //       if (workbook) {
  //         const valueChangeListener = workbook.onCellValueChange?.((changeInfo: any) => {
  //           handleSpreadsheetChange(changeInfo);
  //         });
  //         if (valueChangeListener) {
  //           changeListenersRef.current.push(valueChangeListener);
  //         }
  //       }
  //       if (commandListener) {
  //         changeListenersRef.current.push(commandListener);
  //       }
  //       console.log("[OptimizedUniver] Change listeners established");
  //     } catch (error) {
  //       console.error("[OptimizedUniver] Failed to setup change listeners:", error);
  //     }
  //   },
  //   [handleSpreadsheetChange]
  // );

  /**
   * Configure high-performance mode optimizations
   */
  // const setupHighPerformanceMode = useCallback((univerAPI: any) => {
  //   let animationFrameId: number;
  //   const optimizedUpdate = () => {
  //     if (animationFrameId) return;
  //     animationFrameId = requestAnimationFrame(() => {
  //       animationFrameId = 0;
  //     });
  //   };
  //   const throttledEventHandler = throttle((_event: any) => {
  //     optimizedUpdate();
  //   }, 16);
  //   univerAPI.onCommandExecuted(throttledEventHandler);
  // }, []);

  /**
   * Configure memory-optimized mode
   */
  // const setupMemoryOptimizedMode = useCallback(
  //   (_univerAPI: any) => {
  //     const cellCache = new Map();
  //     const maxCacheSize = 1000;
  //     const cleanupCache = () => {
  //       if (cellCache.size > maxCacheSize) {
  //         const keysToDelete = Array.from(cellCache.keys()).slice(
  //           0,
  //           cellCache.size - maxCacheSize
  //         );
  //         keysToDelete.forEach((key) => cellCache.delete(key));
  //       }
  //     };
  //     setInterval(() => {
  //       cleanupCache();
  //       if ((performance as any).memory) {
  //         const memUsage = (performance as any).memory.usedJSHeapSize;
  //         // if (memUsage > performanceConfig.memoryLimit) {
  //         //   cleanupCache();
  //         // }
  //       }
  //     }, 10000);
  //   },
  //   []
  // );

  /**
   * Throttle utility for performance optimization
   */
  // const throttle = useCallback((func: Function, limit: number) => {
  //   let inThrottle: boolean;
  //   return function (this: any, ...args: any[]) {
  //     if (!inThrottle) {
  //       func.apply(this, args);
  //       inThrottle = true;
  //       setTimeout(() => (inThrottle = false), limit);
  //     }
  //   };
  // }, []);

  /**
   * Optimized data extraction with size limits and memoization
   */
  // const getOptimizedSpreadsheetData = useCallback(() => {
  //   if (!univerAPIRef.current) return null;
  //   try {
  //     const univerAPI = univerAPIRef.current;
  //     const activeWorkbook = univerAPI.getActiveWorkbook();
  //     if (!activeWorkbook) return null;
  //     const activeSheet = activeWorkbook.getActiveSheet();
  //     if (!activeSheet) return null;
  //     return null;
  //   } catch (error) {
  //     console.warn("[OptimizedUniver] Error extracting data:", error);
  //     return null;
  //   }
  // }, [performanceMode]);

  /**
   * Cleanup function for performance optimization and sync
   */
  const cleanup = useCallback(() => {
    // // Clear sync timeouts
    // if (syncTimeoutRef.current) {
    //   clearTimeout(syncTimeoutRef.current);
    //   syncTimeoutRef.current = null;
    // }
    // if (retryTimeoutRef.current) {
    //   clearTimeout(retryTimeoutRef.current);
    //   retryTimeoutRef.current = null;
    // }
    // // Remove change listeners
    // changeListenersRef.current.forEach((unsubscribe) => {
    //   if (typeof unsubscribe === "function") {
    //     try {
    //       unsubscribe();
    //     } catch (error) {
    //       console.warn("[OptimizedUniver] Error removing listener:", error);
    //     }
    //   }
    // });
    // changeListenersRef.current = [];

    // Cleanup Univer API
    if (univerAPIRef.current) {
      try {
        univerAPIRef.current.dispose?.();
      } catch (error) {
        console.warn("[OptimizedUniver] Cleanup error:", error);
      }
    }

    univerAPIRef.current = null;
    (window as any).__univer = null;
    (window as any).__getSpreadsheetData = null;
    setIsReady(false);
  }, []);

  // Initialize on mount
  useEffect(() => {
    const timer = setTimeout(initializeUniver, 100); // Small delay for container readiness
    return () => {
      clearTimeout(timer);
      cleanup();
    };
  }, [initializeUniver, cleanup]);

  // Initialize spreadsheet data and expose API globally
  // useEffect(() => {
  //   if (isReady) {
  //     (window as any).__getSpreadsheetData = getOptimizedSpreadsheetData;
  //     const initialSnapshot = getOptimizedSpreadsheetData();
  //     if (initialSnapshot) {
  //       setSpreadsheetData(initialSnapshot);
  //       onDataChange?.(initialSnapshot);
  //     }
  //   }
  // }, [isReady, getOptimizedSpreadsheetData, onDataChange]);

  return (
    <div className="flex flex-col h-full">
      {/* Performance monitoring and sync status (commented out) */}
      {false && (
        <div className="flex items-center gap-4 px-3 py-1 bg-gray-50 dark:bg-gray-900 text-xs">
          <span>Mode: {performanceMode}</span>
        </div>
      )}

      {/* Real-time sync status bar (commented out) */}
      {false && (
        <div className="flex items-center justify-between px-3 py-1 bg-background border-b text-xs" />
      )}

      {/* Univer Container */}
      <div ref={containerRef} className={`flex-1 ${className}`} />

      {/* Loading state */}
      {!isReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/80">
          <div className="text-center space-y-2">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-muted-foreground">
              Initializing spreadsheet...
            </p>
            <p className="text-xs text-muted-foreground">
              Mode: {performanceMode}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
