"use client";

import type React from "react";
import { useState, useRef, useEffect } from "react";
import {
  CodeBlock,
  CodeBlockCopyButton,
} from "@/components/ai-elements/code-block";

// Import cell tool handler for AI tool execution
import "@/lib/tools/cell-tool-handler";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import { Loader2, Bot, User, Wrench, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { loadingWords } from "@/lib/loading-words";

// AI SDK Components
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputSubmit,
  PromptInputToolbar,
  PromptInputTools,
  PromptInputButton,
  PromptInputModelSelect,
  PromptInputModelSelectTrigger,
  PromptInputModelSelectContent,
  PromptInputModelSelectItem,
  PromptInputModelSelectValue,
} from "@/components/ai-elements/prompt-input";
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolOutput,
  ToolInput,
} from "@/components/ai-elements/tool";

interface ToolExecution {
  id: string;
  toolCallId: string;
  name: string;
  state:
    | "input-streaming"
    | "input-available"
    | "output-available"
    | "output-error";
  arguments?: any;
  result?: any;
  error?: any;
  timestamp: Date;
}

interface Message {
  id: string;
  type: "system" | "user" | "tool" | "assistant";
  content: string;
  timestamp: Date;
  toolName?: string;
  isToolCall?: boolean;
  toolCalls?: Array<{
    id: string;
    name: string;
    arguments: any;
    type: string;
  }>;
  toolResults?: Array<{
    toolCallId: string;
    name: string;
    result: any;
    error?: string;
    type: string;
  }>;
  toolExecutions?: Map<string, ToolExecution>;
}

export function ChatPanel() {
  const sessionIdRef = useRef<string>("");
  const [sessionId, setSessionId] = useState<string>("");

  /**
   * Converts column index to letter (e.g., 0 -> A, 25 -> Z, 26 -> AA)
   */
  const columnIndexToLetter = (index: number): string => {
    let letter = "";
    while (index >= 0) {
      letter = String.fromCharCode(65 + (index % 26)) + letter;
      index = Math.floor(index / 26) - 1;
    }
    return letter;
  };

  // Initialize session ID in useEffect to avoid hydration mismatch
  useEffect(() => {
    if (typeof window !== "undefined") {
      let s = localStorage.getItem("cc.sid");
      if (!s) {
        s = crypto.randomUUID();
        localStorage.setItem("cc.sid", s);
      }
      sessionIdRef.current = s;
      setSessionId(s);
    }
  }, []);

  // Manual chat state management - simpler and more reliable
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [mode, setMode] = useState<"agent" | "ask">("agent");

  // Add status state for PromptInput
  const [status, setStatus] = useState<"ready" | "streaming">("ready");

  // Model selection state
  const [selectedModel, setSelectedModel] = useState("gpt-4o-mini");

  // Available models
  const models = [
    { id: "gpt-4o-mini", name: "GPT-4o Mini", description: "Fast & efficient" },
    { id: "gpt-4o", name: "GPT-4o", description: "Most capable" },
    { id: "gpt-3.5-turbo", name: "GPT-3.5 Turbo", description: "Fastest" },
  ];

  // Suggestions for spreadsheet interactions
  const suggestions = [
    "What's inside my spreadsheet?",
    "Analyze my data",
    "Insert some transactions",
    "Create a chart from my data",
  ];

  const [currentLoadingWordIndex, setCurrentLoadingWordIndex] = useState(0);

  // Rotate loading words every 1.5 seconds
  useEffect(() => {
    if (isLoading) {
      const interval = setInterval(() => {
        setCurrentLoadingWordIndex((prev) => (prev + 1) % loadingWords.length);
      }, 1500);
      return () => clearInterval(interval);
    }
  }, [isLoading, loadingWords.length]);

  /**
   * Extracts current spreadsheet data from Univer
   */
  const getSpreadsheetData = () => {
    try {
      if (typeof window !== "undefined" && (window as any).__univer) {
        const univerAPI = (window as any).__univer;
        const activeWorkbook = univerAPI.getActiveWorkbook();

        if (activeWorkbook) {
          const activeSheet = activeWorkbook.getActiveSheet();
          const workbookData = {
            id: activeWorkbook.getId?.() || "unknown",
            name: activeWorkbook.getName?.() || "Active Workbook",
            sheets: [] as any[],
          };

          if (activeSheet) {
            const sheetName = activeSheet.getName?.() || "Sheet1";
            const sheetId = activeSheet.getSheetId?.() || "sheet1";

            // Get current selection information
            let selectionInfo = null;
            try {
              const selection = activeSheet.getSelection?.();
              if (selection) {
                // Try multiple methods to get selection
                let ranges = null;
                let activeRange = null;

                // Method 1: Try getActiveRangeList() for multi-range selections (Univer specific)
                try {
                  ranges = selection.getActiveRangeList?.();
                } catch (e: any) {}

                // Method 3: Try getActiveRange() for single range
                try {
                  activeRange = selection.getActiveRange?.();
                } catch (e: any) {}

                // Use ranges if available, otherwise fall back to activeRange
                const rangeToUse =
                  ranges && ranges.length > 0 ? ranges[0] : activeRange;

                if (rangeToUse) {
                  const startRow =
                    rangeToUse.getRow?.() ?? rangeToUse.startRow ?? 0;
                  const startCol =
                    rangeToUse.getColumn?.() ?? rangeToUse.startColumn ?? 0;
                  const endRow =
                    rangeToUse.getLastRow?.() ?? rangeToUse.endRow ?? startRow;
                  const endCol =
                    rangeToUse.getLastColumn?.() ??
                    rangeToUse.endColumn ??
                    startCol;
                  const address =
                    rangeToUse.getA1Notation?.() ||
                    `${columnIndexToLetter(startCol)}${startRow + 1}${
                      startRow !== endRow || startCol !== endCol
                        ? ":" + columnIndexToLetter(endCol) + (endRow + 1)
                        : ""
                    }`;

                  selectionInfo = {
                    startRow,
                    startCol,
                    endRow,
                    endCol,
                    address,
                    isRange: startRow !== endRow || startCol !== endCol,
                  };
                }
              }
            } catch (selectionError) {
              console.warn(
                "[Spreadsheet] Could not get selection info:",
                selectionError
              );
            }

            // Get actual cell data from the sheet
            const cellData: any[] = [];

            try {
              // Get a reasonable range of data
              const range = activeSheet.getRange("A1:Z100");
              const values = range?.getValues?.();

              if (values && Array.isArray(values)) {
                // Filter out completely empty rows but be more lenient
                const nonEmptyData = values.filter(
                  (row) =>
                    Array.isArray(row) &&
                    row.some(
                      (cell) =>
                        cell !== null &&
                        cell !== undefined &&
                        String(cell).trim() !== ""
                    )
                );

                cellData.push(...nonEmptyData);
              }
            } catch (rangeError) {
              console.warn(
                "[Spreadsheet] Could not get range data:",
                rangeError
              );
              // Try simpler approach if range fails
              try {
                const cellValue = activeSheet.getRange("A1")?.getValue?.();

                if (
                  cellValue !== null &&
                  cellValue !== undefined &&
                  String(cellValue).trim() !== ""
                ) {
                  cellData.push([cellValue]);
                }
              } catch (cellError) {
                console.warn(
                  "[Spreadsheet] Could not get single cell data:",
                  cellError
                );
              }
            }

            const sheetData = {
              id: sheetId,
              name: sheetName,
              data: cellData,
              rowCount: cellData.length,
              colCount:
                cellData.length > 0
                  ? Math.max(...cellData.map((row) => row?.length || 0))
                  : 0,
              selection: selectionInfo,
            };

            workbookData.sheets.push(sheetData);
          }

          const hasData =
            workbookData.sheets.length > 0 &&
            workbookData.sheets[0].data.length > 0;

          return {
            ...workbookData,
            lastModified: new Date().toISOString(),
            hasData,
          };
        }
      }
    } catch (error) {
      console.warn("Error extracting spreadsheet data:", error);
    }

    return null;
  };

  /**
   * Handles sending messages via button click
   */
  const handleSend = async (e?: React.FormEvent, directMessage?: string) => {
    if (e) {
      e.preventDefault();
    }

    const messageToSend = directMessage || input.trim();
    if (!messageToSend) {
      return;
    }

    // Don't send if session ID isn't ready yet
    if (!sessionId) {
      return;
    }

    try {
      // Clear input and error immediately for better UX
      if (!directMessage) {
        setInput("");
      }
      setError(null);
      setIsLoading(true);
      setStatus("streaming"); // Set status to streaming when starting

      // Create new user message
      const userMessage: Message = {
        id: crypto.randomUUID(),
        type: "user",
        content: messageToSend,
        timestamp: new Date(),
      };

      // Add user message to the conversation
      const updatedMessages = [...messages, userMessage];
      setMessages(updatedMessages);

      // Convert to API format (need to map our Message type to what API expects)
      const apiMessages = updatedMessages
        .map((msg) => ({
          role: msg.type === "user" ? "user" : "assistant",
          content: msg.content,
        }))
        .filter((msg) => msg.content && msg.content.trim()); // Filter out empty messages

      // Extract current spreadsheet data
      const spreadsheetData = getSpreadsheetData();

      console.log("********* spreadsheetData *********");
      console.log(spreadsheetData);
      console.log("*********");

      // Make API call directly
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: apiMessages,
          sessionId: sessionIdRef.current,
          spreadsheetData,
          model: selectedModel,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      // Handle streaming response
      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("No response body");
      }

      const decoder = new TextDecoder();
      let assistantContent = "";

      // Create assistant message
      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        type: "assistant",
        content: "",
        timestamp: new Date(),
        toolExecutions: new Map(),
      };

      // Add empty assistant message
      setMessages([...updatedMessages, assistantMessage]);

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);

          // Parse UI message stream chunks
          if (chunk.trim()) {
            try {
              // Handle data: prefix for SSE
              const lines = chunk.split("\n");
              for (const line of lines) {
                if (line.startsWith("data: ")) {
                  const data = line.slice(6);
                  if (data === "[DONE]") continue;

                  try {
                    const parsed = JSON.parse(data);

                    if (parsed.type === "text-delta") {
                      assistantContent += parsed.delta;
                    } else if (parsed.type === "finish") {
                    } else if (parsed.type === "finish-step") {
                    } else if (parsed.type === "tool-input-start") {
                      // Create new tool execution with input-streaming state
                      const toolExecution: ToolExecution = {
                        id: crypto.randomUUID(),
                        toolCallId: parsed.toolCallId || crypto.randomUUID(),
                        name: parsed.toolName || "unknown",
                        state: "input-streaming",
                        timestamp: new Date(),
                      };
                      assistantMessage.toolExecutions!.set(
                        toolExecution.toolCallId,
                        toolExecution
                      );
                    } else if (parsed.type === "tool-input-delta") {
                      // Update existing tool execution with streaming input
                      const existing = assistantMessage.toolExecutions!.get(
                        parsed.toolCallId
                      );
                      if (existing) {
                        existing.arguments = {
                          ...existing.arguments,
                          ...parsed.inputDelta,
                        };
                        existing.state = "input-streaming";
                        assistantMessage.toolExecutions!.set(
                          parsed.toolCallId,
                          existing
                        );
                      }
                    } else if (parsed.type === "tool-input-available") {
                      // Update tool execution state to input-available (running)
                      let toolExecution = assistantMessage.toolExecutions!.get(
                        parsed.toolCallId
                      );
                      if (!toolExecution) {
                        // Create if it doesn't exist (fallback for direct input-available)
                        toolExecution = {
                          id: crypto.randomUUID(),
                          toolCallId: parsed.toolCallId || crypto.randomUUID(),
                          name: parsed.toolName || "unknown",
                          state: "input-available",
                          timestamp: new Date(),
                        };
                      } else {
                        toolExecution.state = "input-available";
                      }
                      toolExecution.arguments = parsed.input || {};
                      toolExecution.name =
                        parsed.toolName || toolExecution.name;
                      assistantMessage.toolExecutions!.set(
                        parsed.toolCallId,
                        toolExecution
                      );

                      // Also maintain backward compatibility with toolCalls
                      if (!assistantMessage.toolCalls) {
                        assistantMessage.toolCalls = [];
                      }
                      assistantMessage.toolCalls.push({
                        id: toolExecution.toolCallId,
                        name: toolExecution.name,
                        arguments: toolExecution.arguments,
                        type: parsed.type,
                      });
                    } else if (parsed.type === "tool-output-available") {
                      // Update tool execution with result
                      let toolExecution = assistantMessage.toolExecutions!.get(
                        parsed.toolCallId
                      );
                      if (!toolExecution) {
                        // Create if it doesn't exist (fallback)
                        toolExecution = {
                          id: crypto.randomUUID(),
                          toolCallId: parsed.toolCallId || "unknown",
                          name: parsed.toolName || "unknown",
                          state: parsed.error
                            ? "output-error"
                            : "output-available",
                          timestamp: new Date(),
                        };
                      } else {
                        toolExecution.state = parsed.error
                          ? "output-error"
                          : "output-available";
                      }
                      toolExecution.result = parsed.output || {};
                      toolExecution.error = parsed.error;
                      toolExecution.name =
                        parsed.toolName || toolExecution.name;
                      assistantMessage.toolExecutions!.set(
                        parsed.toolCallId,
                        toolExecution
                      );

                      // Also maintain backward compatibility with toolResults
                      if (!assistantMessage.toolResults) {
                        assistantMessage.toolResults = [];
                      }
                      assistantMessage.toolResults.push({
                        toolCallId: toolExecution.toolCallId,
                        name: toolExecution.name,
                        result: toolExecution.result,
                        error: toolExecution.error,
                        type: parsed.type,
                      });

                      // Execute the tool result in the spreadsheet
                      const handleToolExecution = (window as any)
                        .__handleToolExecution;
                      if (handleToolExecution && parsed.output) {
                        handleToolExecution(toolExecution.name, parsed.output);
                      }
                    } else if (parsed.type === "tool-call") {
                      // Handle direct tool call (fallback compatibility)
                      if (!assistantMessage.toolCalls) {
                        assistantMessage.toolCalls = [];
                      }
                      assistantMessage.toolCalls.push({
                        id: parsed.toolCallId || crypto.randomUUID(),
                        name: parsed.toolName || "unknown",
                        arguments: parsed.arguments || {},
                        type: "tool-call",
                      });
                    } else if (parsed.type === "tool-result") {
                      // Handle direct tool result (fallback compatibility)
                      if (!assistantMessage.toolResults) {
                        assistantMessage.toolResults = [];
                      }
                      assistantMessage.toolResults.push({
                        toolCallId: parsed.toolCallId || "unknown",
                        name: parsed.toolName || "unknown",
                        result: parsed.result || {},
                        error: parsed.error,
                        type: "tool-result",
                      });

                      // Execute the tool result in the spreadsheet
                      const handleToolExecution = (window as any)
                        .__handleToolExecution;
                      if (handleToolExecution && parsed.result) {
                        handleToolExecution(
                          parsed.toolName || "unknown",
                          parsed.result
                        );
                      }
                    } else {
                    }
                  } catch (parseError) {
                    console.warn(
                      "[Chat] Failed to parse chunk data:",
                      parseError
                    );
                  }
                }
              }

              // Update the message with current content and tool data
              if (
                assistantContent ||
                assistantMessage.toolCalls ||
                assistantMessage.toolResults ||
                assistantMessage.toolExecutions?.size
              ) {
                const updatedAssistantMessage = {
                  ...assistantMessage,
                  content: assistantContent,
                  toolCalls: assistantMessage.toolCalls || [],
                  toolResults: assistantMessage.toolResults || [],
                  toolExecutions: new Map(assistantMessage.toolExecutions),
                };

                setMessages((prev) => {
                  const newMessages = [...prev];
                  const lastIndex = newMessages.length - 1;
                  if (
                    lastIndex >= 0 &&
                    newMessages[lastIndex].type === "assistant"
                  ) {
                    newMessages[lastIndex] = updatedAssistantMessage;
                  }
                  return newMessages;
                });
              }
            } catch (parseError) {
              console.warn("[Chat] Failed to parse chunk:", parseError);
              // Fallback to text handling
              assistantContent += chunk;
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
    } catch (error) {
      console.error("[Chat] Error sending message:", error);
      setError(error instanceof Error ? error : new Error("Unknown error"));
      // Restore input on error (only if not a direct message)
      if (!directMessage) {
        setInput(messageToSend);
      }
    } finally {
      setIsLoading(false);
      setStatus("ready"); // Set status to ready when finished
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  };

  const getMessageIcon = (type: Message["type"]) => {
    switch (type) {
      case "system":
      case "assistant":
        return <Bot className="h-4 w-4" />;
      case "user":
        return <User className="h-4 w-4" />;
      case "tool":
        return <Wrench className="h-4 w-4 text-orange-600" />;
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10">
            <Sparkles className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h2 className="font-semibold text-base">AI Assistant</h2>
            <p className="text-xs text-muted-foreground">
              Powered by {selectedModel}
            </p>
          </div>
        </div>

        {/* Model Selector */}
        <PromptInputModelSelect
          value={selectedModel}
          onValueChange={setSelectedModel}
        >
          <PromptInputModelSelectTrigger className="h-8 px-3 text-xs border rounded-md">
            <PromptInputModelSelectValue />
          </PromptInputModelSelectTrigger>
          <PromptInputModelSelectContent>
            {models.map((model) => (
              <PromptInputModelSelectItem key={model.id} value={model.id}>
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{model.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {model.description}
                  </span>
                </div>
              </PromptInputModelSelectItem>
            ))}
          </PromptInputModelSelectContent>
        </PromptInputModelSelect>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-hidden">
        <Conversation className="h-full">
          <ConversationContent>
            {!sessionId && (
              <Message from="assistant">
                <MessageContent>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Initializing chat session...</span>
                  </div>
                </MessageContent>
              </Message>
            )}

            {messages.map((message) => {
              // Skip empty assistant messages during loading
              if (
                message.type === "assistant" &&
                !message.content &&
                isLoading
              ) {
                return null;
              }

              return (
                <Message
                  key={message.id}
                  from={message.type === "user" ? "user" : "assistant"}
                >
                  <MessageContent>
                    {message.type === "tool" ? (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        {getMessageIcon(message.type)}
                        <span>{message.content}</span>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {/* Message Header */}
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          {getMessageIcon(message.type)}
                          <span className="capitalize font-medium">
                            {message.type}
                          </span>
                          {message.toolName && (
                            <Badge variant="secondary" className="text-xs">
                              {message.toolName}
                            </Badge>
                          )}
                          <span className="ml-auto">
                            {formatTime(message.timestamp)}
                          </span>
                        </div>

                        {/* Message Content */}
                        {message.content && (
                          <div className="text-sm leading-relaxed">
                            {message.content.split("\n").map((line, index) => (
                              <p
                                key={index}
                                className={index > 0 ? "mt-2" : ""}
                              >
                                {line}
                              </p>
                            ))}
                          </div>
                        )}

                        {/* Tool Executions */}
                        {message.toolExecutions &&
                          message.toolExecutions.size > 0 && (
                            <div className="space-y-2">
                              {Array.from(message.toolExecutions.values())
                                .sort(
                                  (a, b) =>
                                    a.timestamp.getTime() -
                                    b.timestamp.getTime()
                                )
                                .map((execution) => (
                                  <Tool key={execution.id} defaultOpen={false}>
                                    <ToolHeader
                                      type={execution.name as any}
                                      state={execution.state}
                                    />
                                    <ToolContent>
                                      <ToolOutput
                                        output={
                                          execution.result ? (
                                            <CodeBlock
                                              code={JSON.stringify(
                                                execution.result,
                                                null,
                                                2
                                              )}
                                              language="json"
                                              showLineNumbers={false}
                                            />
                                          ) : undefined
                                        }
                                        errorText={execution.error}
                                      />
                                    </ToolContent>
                                  </Tool>
                                ))}
                            </div>
                          )}
                      </div>
                    )}
                  </MessageContent>
                </Message>
              );
            })}

            {isLoading && (
              <Message from="assistant">
                <MessageContent>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{loadingWords[currentLoadingWordIndex]}</span>
                  </div>
                </MessageContent>
              </Message>
            )}

            {error && (
              <Message from="assistant">
                <MessageContent>
                  <div className="flex items-center justify-between p-3 bg-red-50 border border-red-200 rounded-lg">
                    <span className="text-sm text-red-700">
                      {error.message || "Failed to send message"}
                    </span>
                    <Button
                      onClick={() => setError(null)}
                      variant="ghost"
                      size="sm"
                      className="h-6 text-xs text-red-600 hover:text-red-700 hover:bg-red-100"
                    >
                      Dismiss
                    </Button>
                  </div>
                </MessageContent>
              </Message>
            )}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>
      </div>

      {/* Input Area */}
      <div className="border-t bg-background">
        <PromptInput onSubmit={handleSend}>
          {/* Suggestions */}
          {!input.trim() &&
            !isLoading &&
            messages.length === 0 &&
            (() => {
              const spreadsheetData = getSpreadsheetData();
              const isEmpty = !spreadsheetData || !spreadsheetData.hasData;
              return isEmpty ? (
                <div className="px-4 p-4">
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        onClick={() => handleSend(undefined, suggestion)}
                        className="px-3 py-1.5 text-xs bg-muted hover:bg-muted/80 rounded-md transition-colors"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null;
            })()}

          {/* Input Field */}
          <div className="p-1">
            <div className="relative">
              <PromptInputTextarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about your spreadsheet..."
                disabled={isLoading || !sessionId}
                className="min-h-12 resize-none pr-12"
              />
              <div className="absolute right-2 bottom-2">
                <PromptInputSubmit
                  disabled={!input.trim() || !sessionId}
                  status={status}
                  className="h-8 w-8"
                />
              </div>
            </div>
          </div>

          {/* Toolbar */}
          <PromptInputToolbar className="px-4 pb-4">
            <PromptInputTools>
              {/* Mode Toggle */}
              <PromptInputButton
                variant="ghost"
                size="sm"
                onClick={() => setMode(mode === "agent" ? "ask" : "agent")}
                className={cn(
                  "text-xs",
                  mode === "agent"
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground"
                )}
              >
                {mode === "agent" ? "Agent Mode" : "Ask Mode"}
              </PromptInputButton>
            </PromptInputTools>

            {/* Stop Button */}
            {isLoading && (
              <PromptInputButton
                variant="ghost"
                size="sm"
                onClick={() => setIsLoading(false)}
                className="text-xs text-red-600 hover:text-red-700"
              >
                Stop
              </PromptInputButton>
            )}
          </PromptInputToolbar>
        </PromptInput>
      </div>
    </div>
  );
}
