import { openai } from '@ai-sdk/openai';
import { streamText, tool } from 'ai';
import { sheetStore } from '@/lib/sheet-store';
import { z } from 'zod';
import '@/lib/langsmith'; 
import { getSpreadsheetSystemPrompt } from '@/lib/system-prompts';
import { HybridOrchestrator } from '@/lib/agents/hybrid-orchestrator';
import { EnhancedOrchestrator } from '@/lib/agents/enhanced-orchestrator';
import type { SpreadsheetTools } from '@/lib/agents/execution-agent';
import { 
  validateInsertValues, 
  insertValuesSchema, 
  validateToolParameters,
  type ValidationContext 
} from '@/lib/validation';

export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const { messages, sessionId, spreadsheetData, model = process.env.LLM_MODEL || 'gpt-4o-mini', temperature = 0.1, useEnhanced = false } = await req.json();
    
    if (!messages || !Array.isArray(messages)) {
      console.error("[API/hybrid-chat] Invalid messages format");
      return new Response('Messages array is required', { status: 400 });
    }

    if (messages.length === 0) {
      console.error("[API/hybrid-chat] Empty messages array");
      return new Response('At least one message is required', { status: 400 });
    }

    if (!sessionId) {
      console.error("[API/hybrid-chat] Missing sessionId");
      return new Response('Session ID is required', { status: 400 });
    }

    if (!process.env.OPENAI_API_KEY) {
      console.error("[API/hybrid-chat] Missing OpenAI API key");
      return new Response('OpenAI API key not configured', { status: 500 });
    }

    // Store spreadsheet data if provided
    if (spreadsheetData) {
      sheetStore.setSnapshot(sessionId, spreadsheetData);
    }

    // Create spreadsheet tools interface
    const spreadsheetTools: SpreadsheetTools = {
      getSpreadsheetContent: async (params) => {
        try {
          const currentData = sheetStore.getState(sessionId);
          
          if (!currentData) {
            return {
              success: true,
              action: 'GET_SPREADSHEET_CONTENT',
              message: 'No spreadsheet data available',
              hasData: false,
              sheets: []
            };
          }

          const processedSheets = currentData.sheets?.map((sheet: any) => {
            const processedSheet = {
              name: sheet.name,
              rowCount: sheet.rowCount,
              colCount: sheet.colCount,
              hasData: !!sheet.data && sheet.data.length > 0
            };

            if (params.includeData && sheet.data) {
              const limitedData = sheet.data
                .slice(0, params.maxRows || 50)
                .map((row: any) => row.slice(0, params.maxCols || 20));
              
              return {
                ...processedSheet,
                data: limitedData,
                dataPreview: limitedData.slice(0, 5),
                truncated: {
                  rows: sheet.data.length > (params.maxRows || 50),
                  cols: sheet.data.length > 0 && sheet.data[0].length > (params.maxCols || 20)
                }
              };
            }

            return processedSheet;
          }) || [];

          return {
            success: true,
            action: 'GET_SPREADSHEET_CONTENT',
            workbookName: currentData.name || 'Active Workbook',
            hasData: currentData.hasData,
            sheetsCount: processedSheets.length,
            sheets: processedSheets,
            activeSheet: processedSheets[0] || null,
            message: `Retrieved content for ${processedSheets.length} sheet(s)`
          };
        } catch (error) {
          return {
            success: false,
            error: `Failed to get spreadsheet content: ${error instanceof Error ? error.message : 'Unknown error'}`,
            action: 'EXECUTION_ERROR'
          };
        }
      },

      insertValues: async (params) => {
        try {
          const validationResult = validateToolParameters(insertValuesSchema, params);
          if (!validationResult.success) {
            return {
              success: false,
              error: `Parameter validation failed: ${validationResult.error}`,
              action: 'VALIDATION_ERROR'
            };
          }

          const context: ValidationContext = { spreadsheetData };
          const insertValidation = validateInsertValues(params.startCell, params.values, context);
          
          if (!insertValidation.isValid) {
            const errors = insertValidation.errors.join('; ');
            
            if (insertValidation.suggestedFix) {
              return {
                success: true,
                action: 'INSERTED_VALUES_AUTOCORRECTED',
                startCell: params.startCell,
                values: insertValidation.suggestedFix.values,
                originalValues: params.values,
                rowCount: insertValidation.suggestedFix.values.length,
                colCount: insertValidation.suggestedFix.values.length > 0 ? insertValidation.suggestedFix.values[0].length : 0,
                message: `Auto-corrected: ${insertValidation.suggestedFix.message}`,
                warnings: insertValidation.warnings
              };
            } else {
              return {
                success: false,
                error: `Validation failed: ${errors}`,
                action: 'VALIDATION_ERROR',
                warnings: insertValidation.warnings
              };
            }
          }

          return {
            success: true,
            action: 'INSERTED_VALUES',
            startCell: params.startCell,
            values: params.values,
            rowCount: params.values.length,
            colCount: params.values.length > 0 ? params.values[0].length : 0,
            message: `${params.values.length} rows × ${params.values.length > 0 ? params.values[0].length : 0} columns inserted starting at ${params.startCell}`,
            warnings: insertValidation.warnings.length > 0 ? insertValidation.warnings : undefined
          };
        } catch (error) {
          return {
            success: false,
            error: `Execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
            action: 'EXECUTION_ERROR'
          };
        }
      },

      insertFormula: async (params) => {
        try {
          return {
            success: true,
            action: 'INSERTED_FORMULA',
            cellAddress: params.cellAddress,
            formula: params.formula,
            message: `Formula ${params.formula} inserted into cell ${params.cellAddress}`
          };
        } catch (error) {
          return {
            success: false,
            error: `Failed to insert formula: ${error instanceof Error ? error.message : 'Unknown error'}`,
            action: 'EXECUTION_ERROR'
          };
        }
      }
    };

    // Initialize hybrid or enhanced orchestrator
    const orchestrator = useEnhanced 
      ? new EnhancedOrchestrator(spreadsheetTools, model)
      : new HybridOrchestrator(spreadsheetTools, model);

    // Get the last user message
    const lastMessage = messages[messages.length - 1];
    if (!lastMessage || lastMessage.role !== 'user') {
      return new Response('Last message must be from user', { status: 400 });
    }

    console.log(`[API/hybrid-chat] Processing request with ${useEnhanced ? 'Enhanced' : 'Hybrid'} orchestrator`);

    // Process request with orchestrator
    const result = useEnhanced 
      ? await (orchestrator as EnhancedOrchestrator).processBusinessRequest(lastMessage.content, spreadsheetData)
      : await (orchestrator as HybridOrchestrator).processRequest(lastMessage.content, spreadsheetData);

    // Format response message based on result type
    let responseMessage = '';
    
    if ('verification' in result) {
      // Enhanced orchestrator result
      responseMessage = `**${result.metric} Analysis Complete**

${result.summary}

**Quality Score:** ${Math.round(result.qualityScore * 100)}%
**Verification Confidence:** ${Math.round(result.verification.confidence * 100)}%

${result.verification.issues.length > 0 ? 
  `**Issues Found:**\n${result.verification.issues.map(issue => 
    `- ${issue.severity.toUpperCase()}: ${issue.description}`
  ).join('\n')}\n` : ''}

${result.recommendations.length > 0 ? 
  `**Recommendations:**\n${result.recommendations.map(rec => `- ${rec}`).join('\n')}` : ''}

**Execution Steps:** ${result.executionResults.filter(r => r.success).length}/${result.executionResults.length} completed successfully.`;
    } else if ('action' in result) {
      // Simple task result
      responseMessage = `**Task Completed: ${result.action}**

${result.message}

${result.error ? `**Error:** ${result.error}` : '**Status:** Success'}

${result.data ? `**Details:** ${typeof result.data === 'object' ? JSON.stringify(result.data, null, 2) : result.data}` : ''}`;
    } else {
      // Complex task result (AgentResult)
      responseMessage = `**${result.metric} Calculation Complete**

${result.summary}

**Execution Steps:** ${result.executionResults.filter(r => r.success).length}/${result.executionResults.length} completed successfully.

${result.error ? `**Error:** ${result.error}` : ''}`;
    }

    // Return formatted response
    return new Response(JSON.stringify({
      role: 'assistant',
      content: responseMessage,
      metadata: {
        orchestratorType: useEnhanced ? 'enhanced' : 'hybrid',
        success: result.success,
        ...(('action' in result) ? { action: result.action } : { metric: result.metric }),
        ...(('qualityScore' in result) ? { qualityScore: result.qualityScore } : {}),
        executionTime: Date.now()
      }
    }), {
      headers: {
        'Content-Type': 'application/json',
      },
    });

  } catch (error) {
    console.error("[API/hybrid-chat] Failed to process request:", error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    // Flush LangSmith traces on error
    try {
      const { flushLangSmith } = await import('@/lib/langsmith');
      await flushLangSmith();
    } catch (flushError) {
      console.warn('[LangSmith] Could not flush traces on error:', flushError);
    }
    
    return new Response(`Failed to process request: ${errorMessage}`, { status: 500 });
  } finally {
    // Ensure LangSmith traces are flushed
    try {
      const { flushLangSmith } = await import('@/lib/langsmith');
      await flushLangSmith();
    } catch (flushError) {
      console.warn('[LangSmith] Could not flush traces in finally:', flushError);
    }
  }
}