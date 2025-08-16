import { NextRequest } from 'next/server';
import { sheetStore } from '@/lib/sheet-store';

export const maxDuration = 10;

interface SyncRequest {
  sessionId: string;
  snapshot: any;
}

interface SyncResponse {
  success: boolean;
  version?: number;
  error?: string;
}

/**
 * POST /api/sheets/sync - Store spreadsheet snapshots with session management
 * Accepts { sessionId, snapshot } and stores in session-scoped in-memory Map
 */
export async function POST(req: NextRequest): Promise<Response> {
  console.log("[API/sheets/sync] Received sync request");
  
  try {
    const { sessionId, snapshot }: SyncRequest = await req.json();
    
    // Validate required fields
    if (!sessionId || typeof sessionId !== 'string') {
      console.error("[API/sheets/sync] Invalid sessionId:", sessionId);
      return Response.json({ 
        success: false, 
        error: 'Valid sessionId is required' 
      }, { status: 400 });
    }
    
    if (!snapshot || typeof snapshot !== 'object') {
      console.error("[API/sheets/sync] Invalid snapshot:", typeof snapshot);
      return Response.json({ 
        success: false, 
        error: 'Valid snapshot object is required' 
      }, { status: 400 });
    }
    
    // Store snapshot using enhanced sheet store
    sheetStore.setSnapshot(sessionId, snapshot);
    const state = sheetStore.getState(sessionId);
    const metadata = sheetStore.getMetadata(sessionId);
    
    // Get version from state, not metadata
    const version = state ? JSON.stringify(state).length : 1; // Simple version based on data size
    
    console.log("[API/sheets/sync] Successfully stored snapshot for session:", sessionId, "data size:", version);
    
    const response: SyncResponse = {
      success: true,
      version: version
    };
    
    return Response.json(response, { 
      status: 200,
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    });
    
  } catch (error) {
    console.error("[API/sheets/sync] Failed to process sync request:", error);
    
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const response: SyncResponse = {
      success: false,
      error: `Failed to sync: ${errorMessage}`
    };
    
    return Response.json(response, { status: 500 });
  }
}

/**
 * GET /api/sheets/sync?sessionId=<id> - Retrieve current session state
 * Optional endpoint for debugging and state verification
 */
export async function GET(req: NextRequest): Promise<Response> {
  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get('sessionId');
  
  if (!sessionId) {
    return Response.json({ 
      success: false, 
      error: 'sessionId parameter is required' 
    }, { status: 400 });
  }
  
  try {
    const state = sheetStore.getState(sessionId);
    const metadata = sheetStore.getMetadata(sessionId);
    
    if (!state || !metadata) {
      return Response.json({ 
        success: false, 
        error: 'Session not found' 
      }, { status: 404 });
    }
    
    return Response.json({
      success: true,
      sessionId,
      version: state ? JSON.stringify(state).length : 0,
      lastUpdated: metadata.lastAccess,
      hasData: !!state
    });
    
  } catch (error) {
    console.error("[API/sheets/sync] Failed to retrieve session:", error);
    return Response.json({ 
      success: false, 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}