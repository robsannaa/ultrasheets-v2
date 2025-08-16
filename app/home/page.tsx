"use client";

import { useEffect, useState } from "react";
import { OptimizedUniver } from "@/components/optimized-univer";
import { ChatPanel } from "@/components/chat-panel";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Button } from "@/components/ui/button";
import { useSupabase } from "@/lib/supabase/context";
import { LogOut, User, Code } from "lucide-react";

export default function HomePage() {
  const [sessionId, setSessionId] = useState<string>("");
  const { user, supabase } = useSupabase();

  // Check if we're on localhost
  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1" ||
      window.location.hostname === "0.0.0.0");

  // Initialize session ID
  useEffect(() => {
    if (typeof window !== "undefined") {
      let sid = localStorage.getItem("cc.sid");
      if (!sid) {
        sid = crypto.randomUUID();
        localStorage.setItem("cc.sid", sid);
      }
      setSessionId(sid);
    }
  }, []);

  const handleLogout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
  };

  if (!sessionId) {
    return (
      <div className="h-full w-full flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-muted-foreground">
            Initializing session...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-hidden flex flex-col">
      {/* Header with user info and logout */}
      <div className="h-12 bg-white border-b border-gray-200 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-md border border-black/10 flex items-center justify-center">
            <span className="text-xs font-semibold">CS</span>
          </div>
          <span className="text-sm tracking-tight font-medium">CellSheet</span>
          {isLocalhost && (
            <div className="flex items-center gap-1 px-2 py-1 bg-yellow-100 text-yellow-800 text-xs rounded-full">
              <Code className="h-3 w-3" />
              Dev Mode {user ? `(${user.email})` : "(No Auth)"}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <User className="h-4 w-4" />
                <span>{user.email}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                className="h-8 px-3"
              >
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </Button>
            </>
          ) : isLocalhost ? (
            <div className="text-sm text-gray-500">
              No auth required in dev mode
            </div>
          ) : (
            <Button variant="outline" size="sm" asChild>
              <a href="/login">Login</a>
            </Button>
          )}
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-hidden">
        <ResizablePanelGroup direction="horizontal" className="h-full">
          <ResizablePanel defaultSize={55} minSize={35}>
            <OptimizedUniver
              sessionId={sessionId}
              performanceMode="high-performance"
            />
          </ResizablePanel>

          <ResizableHandle />

          <ResizablePanel defaultSize={45} minSize={35} maxSize={60}>
            <ChatPanel />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </div>
  );
}
