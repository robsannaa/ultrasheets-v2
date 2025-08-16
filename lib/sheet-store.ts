// Enhanced state store with versioning and change tracking
interface SheetState {
  snapshot: any;
  version: number;
  lastUpdated: Date;
  changeHistory: SheetChange[];
  metadata: SessionMetadata;
}

interface SheetChange {
  id: string;
  type: 'cell' | 'formula' | 'format' | 'sheet' | 'range';
  timestamp: Date;
  delta: any;
  range?: string;
  sheetId?: string;
}

interface SessionMetadata {
  sessionId: string;
  createdAt: Date;
  lastAccess: Date;
  userAgent?: string;
  activeSheets: string[];
}

interface QueryOptions {
  range?: string;
  sheetId?: string;
  includeFormulas?: boolean;
  includeFormatting?: boolean;
  maxChanges?: number;
}

declare global {
  var __enhancedSheetStore: Map<string, SheetState> | undefined;
  var __storeCleanupTimer: NodeJS.Timeout | undefined;
  var __sheetStore: Map<string, any> | undefined;
}

/**
 * Enhanced sheet store with state management, versioning, and efficient querying
 */
class EnhancedSheetStore {
  private store: Map<string, SheetState>;
  private readonly MAX_HISTORY = 100;
  private readonly SESSION_TTL = 24 * 60 * 60 * 1000; // 24 hours

  constructor() {
    if (!global.__enhancedSheetStore) {
      console.log("[enhanced-sheet-store] Initializing global store");
      global.__enhancedSheetStore = new Map<string, SheetState>();
      this.startCleanupTimer();
    }
    this.store = global.__enhancedSheetStore;
  }

  /**
   * Updates sheet state with delta changes for efficient real-time updates
   */
  updateState(sessionId: string, delta: any, changeType: SheetChange['type'] = 'cell'): void {
    const existing = this.store.get(sessionId);
    const now = new Date();
    
    if (existing) {
      // Apply delta to existing state
      const newSnapshot = this.applyDelta(existing.snapshot, delta);
      const change: SheetChange = {
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        type: changeType,
        timestamp: now,
        delta,
        range: delta.range,
        sheetId: delta.sheetId
      };

      const updatedState: SheetState = {
        ...existing,
        snapshot: newSnapshot,
        version: existing.version + 1,
        lastUpdated: now,
        changeHistory: [
          change,
          ...existing.changeHistory.slice(0, this.MAX_HISTORY - 1)
        ],
        metadata: {
          ...existing.metadata,
          lastAccess: now
        }
      };

      this.store.set(sessionId, updatedState);
    } else {
      // Create new state
      const newState: SheetState = {
        snapshot: delta,
        version: 1,
        lastUpdated: now,
        changeHistory: [],
        metadata: {
          sessionId,
          createdAt: now,
          lastAccess: now,
          activeSheets: this.extractSheetIds(delta)
        }
      };
      
      this.store.set(sessionId, newState);
    }
    
    console.debug(`[enhanced-sheet-store] Updated session ${sessionId}, version ${this.store.get(sessionId)?.version}`);
  }

  /**
   * Sets complete snapshot (for backward compatibility and full refreshes)
   */
  setSnapshot(sessionId: string, snapshot: any): void {
    this.updateState(sessionId, snapshot, 'sheet');
  }

  /**
   * Retrieves current state with optional filtering for AI context optimization
   */
  getState(sessionId: string, options: QueryOptions = {}): any {
    const state = this.store.get(sessionId);
    if (!state) return null;

    // Update last access
    state.metadata.lastAccess = new Date();
    
    if (!options.range && !options.sheetId) {
      return state.snapshot;
    }

    // Filter data based on query options
    return this.filterSnapshot(state.snapshot, options);
  }

  /**
   * Gets recent changes for incremental AI context updates
   */
  getRecentChanges(sessionId: string, since?: Date, maxChanges = 10): SheetChange[] {
    const state = this.store.get(sessionId);
    if (!state) return [];

    let changes = state.changeHistory;
    
    if (since) {
      changes = changes.filter(change => change.timestamp > since);
    }
    
    return changes.slice(0, maxChanges);
  }

  /**
   * Gets state metadata for session management
   */
  getMetadata(sessionId: string): SessionMetadata | null {
    const state = this.store.get(sessionId);
    return state?.metadata || null;
  }

  /**
   * Lists all active sessions
   */
  listSessions(): string[] {
    return Array.from(this.store.keys());
  }

  /**
   * Cleans up expired sessions
   */
  cleanup(): number {
    const now = new Date();
    let cleaned = 0;

    for (const [sessionId, state] of this.store) {
      const age = now.getTime() - state.metadata.lastAccess.getTime();
      if (age > this.SESSION_TTL) {
        this.store.delete(sessionId);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      console.log(`[enhanced-sheet-store] Cleaned up ${cleaned} expired sessions`);
    }

    return cleaned;
  }

  /**
   * Gets store statistics for monitoring
   */
  getStats(): any {
    const sessions = Array.from(this.store.values());
    return {
      totalSessions: sessions.length,
      totalMemoryKB: Math.round(this.estimateMemoryUsage() / 1024),
      oldestSession: sessions.reduce((oldest, s) => 
        !oldest || s.metadata.createdAt < oldest.metadata.createdAt ? s : oldest, 
        null as SheetState | null
      )?.metadata.createdAt,
      averageVersion: sessions.reduce((sum, s) => sum + s.version, 0) / sessions.length || 0
    };
  }

  private applyDelta(existing: any, delta: any): any {
    // Simple merge strategy - in production, implement proper operational transforms
    return { ...existing, ...delta };
  }

  private filterSnapshot(snapshot: any, options: QueryOptions): any {
    // Implement range/sheet filtering logic based on Univer data structure
    if (options.sheetId && snapshot.sheets) {
      const sheet = snapshot.sheets[options.sheetId];
      return sheet ? { sheets: { [options.sheetId]: sheet } } : null;
    }
    
    return snapshot;
  }

  private extractSheetIds(snapshot: any): string[] {
    if (!snapshot?.sheets) return [];
    return Object.keys(snapshot.sheets);
  }

  private estimateMemoryUsage(): number {
    return JSON.stringify(Array.from(this.store)).length * 2; // Rough estimate
  }

  private startCleanupTimer(): void {
    if (!global.__storeCleanupTimer) {
      global.__storeCleanupTimer = setInterval(() => {
        this.cleanup();
      }, 5 * 60 * 1000); // Cleanup every 5 minutes
    }
  }
}

// Export singleton instance
export const sheetStore = new EnhancedSheetStore();

// Backward compatibility
export const legacySheetStore = global.__sheetStore || new Map();
