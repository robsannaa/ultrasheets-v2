export const runtime = "nodejs";

import { sheetStore } from "@/lib/sheet-store";

/**
 * Performance monitoring and health check API for spreadsheet backend
 */

/**
 * GET /api/monitor - Get system health and performance metrics
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const metric = url.searchParams.get('metric');
    const sessionId = url.searchParams.get('sessionId');

    const stats = sheetStore.getStats();
    const sessions = sheetStore.listSessions();

    const healthCheck = {
      timestamp: new Date().toISOString(),
      status: 'healthy',
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      store: stats,
      activeSessionCount: sessions.length
    };

    // Specific metrics
    switch (metric) {
      case 'sessions':
        return Response.json({
          ...healthCheck,
          sessions: sessions.map(id => ({
            sessionId: id,
            ...sheetStore.getMetadata(id),
            hasData: !!sheetStore.getState(id)
          }))
        });

      case 'memory':
        return Response.json({
          ...healthCheck,
          memoryBreakdown: {
            process: process.memoryUsage(),
            storeEstimate: `${stats.totalMemoryKB}KB`,
            sessionDetails: sessions.map(id => ({
              sessionId: id,
              memoryKB: Math.round(JSON.stringify(sheetStore.getState(id) || {}).length / 1024)
            }))
          }
        });

      case 'performance':
        const start = performance.now();
        const testSession = `test-${Date.now()}`;
        
        // Performance test
        sheetStore.setSnapshot(testSession, { test: 'data' });
        const state = sheetStore.getState(testSession);
        const metadata = sheetStore.getMetadata(testSession);
        const testDuration = performance.now() - start;

        return Response.json({
          ...healthCheck,
          performance: {
            basicOperationMs: Math.round(testDuration * 100) / 100,
            storeOperations: {
              write: 'OK',
              read: state ? 'OK' : 'FAIL',
              metadata: metadata ? 'OK' : 'FAIL'
            }
          }
        });

      default:
        if (sessionId) {
          // Session-specific health
          const sessionMetadata = sheetStore.getMetadata(sessionId);
          const sessionState = sheetStore.getState(sessionId);
          const recentChanges = sheetStore.getRecentChanges(sessionId, undefined, 5);

          if (!sessionMetadata) {
            return Response.json({ error: "Session not found" }, { status: 404 });
          }

          return Response.json({
            ...healthCheck,
            session: {
              ...sessionMetadata,
              hasData: !!sessionState,
              dataSize: sessionState ? JSON.stringify(sessionState).length : 0,
              recentChanges: recentChanges.length,
              lastActivity: sessionMetadata.lastAccess
            }
          });
        }

        return Response.json(healthCheck);
    }
  } catch (error) {
    console.error("[Monitor] GET error:", error);
    return Response.json({
      timestamp: new Date().toISOString(),
      status: 'error',
      error: error instanceof Error ? error.message : "Unknown error",
      uptime: process.uptime(),
      memory: process.memoryUsage()
    }, { status: 500 });
  }
}

/**
 * POST /api/monitor - Trigger maintenance operations
 */
export async function POST(req: Request) {
  try {
    const { action } = await req.json();

    switch (action) {
      case 'cleanup':
        const cleaned = sheetStore.cleanup();
        return Response.json({
          action: 'cleanup',
          cleaned,
          remainingSessions: sheetStore.listSessions().length,
          timestamp: new Date().toISOString()
        });

      case 'gc':
        // Force garbage collection if available
        if (global.gc) {
          global.gc();
          return Response.json({
            action: 'gc',
            status: 'completed',
            memoryAfter: process.memoryUsage(),
            timestamp: new Date().toISOString()
          });
        } else {
          return Response.json({
            action: 'gc',
            status: 'unavailable',
            message: 'Garbage collection not exposed',
            timestamp: new Date().toISOString()
          });
        }

      default:
        return Response.json({
          error: "Unknown action",
          supportedActions: ['cleanup', 'gc']
        }, { status: 400 });
    }
  } catch (error) {
    console.error("[Monitor] POST error:", error);
    return Response.json({
      error: "Monitor action failed",
      details: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 });
  }
}