export const runtime = "nodejs";

import { sheetStore } from "@/lib/sheet-store";

/**
 * Session management API for spreadsheet state lifecycle
 */

/**
 * GET /api/sessions - List all active sessions with metadata
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const sessionId = url.searchParams.get('sessionId');

    if (sessionId) {
      // Get specific session details
      const metadata = sheetStore.getMetadata(sessionId);
      if (!metadata) {
        return Response.json({ error: "Session not found" }, { status: 404 });
      }

      const state = sheetStore.getState(sessionId);
      const recentChanges = sheetStore.getRecentChanges(sessionId, undefined, 5);

      return Response.json({
        session: {
          ...metadata,
          hasData: !!state,
          recentChangeCount: recentChanges.length
        }
      });
    } else {
      // List all sessions
      const sessions = sheetStore.listSessions();
      const sessionDetails = sessions.map(id => {
        const metadata = sheetStore.getMetadata(id);
        const state = sheetStore.getState(id);
        return {
          sessionId: id,
          ...metadata,
          hasData: !!state,
          memoryUsageKB: Math.round(JSON.stringify(state || {}).length / 1024)
        };
      });

      return Response.json({
        sessions: sessionDetails,
        totalSessions: sessions.length,
        storeStats: sheetStore.getStats()
      });
    }
  } catch (error) {
    console.error("[Sessions] GET error:", error);
    return Response.json({ 
      error: "Failed to get sessions", 
      details: error instanceof Error ? error.message : "Unknown error" 
    }, { status: 500 });
  }
}

/**
 * POST /api/sessions - Create or initialize session
 */
export async function POST(req: Request) {
  try {
    const { sessionId, userAgent, initialData } = await req.json();

    if (!sessionId) {
      return Response.json({ error: "Missing sessionId" }, { status: 400 });
    }

    const existingMetadata = sheetStore.getMetadata(sessionId);
    
    if (existingMetadata) {
      // Session exists, update metadata
      return Response.json({
        sessionId,
        action: 'updated',
        metadata: existingMetadata
      });
    } else {
      // Create new session
      if (initialData) {
        sheetStore.setSnapshot(sessionId, initialData);
      }

      const metadata = sheetStore.getMetadata(sessionId);
      
      return Response.json({
        sessionId,
        action: 'created',
        metadata
      }, { status: 201 });
    }
  } catch (error) {
    console.error("[Sessions] POST error:", error);
    return Response.json({ 
      error: "Failed to create/update session", 
      details: error instanceof Error ? error.message : "Unknown error" 
    }, { status: 500 });
  }
}

/**
 * DELETE /api/sessions - Clean up sessions
 */
export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    const sessionId = url.searchParams.get('sessionId');
    const cleanup = url.searchParams.get('cleanup') === 'true';

    if (sessionId) {
      // Delete specific session
      const metadata = sheetStore.getMetadata(sessionId);
      if (!metadata) {
        return Response.json({ error: "Session not found" }, { status: 404 });
      }

      // For now, we can't delete individual sessions with current store design
      // This would require extending the store with a delete method
      return Response.json({ 
        error: "Individual session deletion not implemented yet" 
      }, { status: 501 });
      
    } else if (cleanup) {
      // Clean up expired sessions
      const cleaned = sheetStore.cleanup();
      return Response.json({
        action: 'cleanup',
        cleaned,
        remainingSessions: sheetStore.listSessions().length
      });
    } else {
      return Response.json({ error: "Specify sessionId or cleanup=true" }, { status: 400 });
    }
  } catch (error) {
    console.error("[Sessions] DELETE error:", error);
    return Response.json({ 
      error: "Failed to delete session(s)", 
      details: error instanceof Error ? error.message : "Unknown error" 
    }, { status: 500 });
  }
}