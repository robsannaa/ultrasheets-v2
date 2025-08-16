/**
 * Example integration of the hybrid agent system with existing chat API
 * This shows how to modify your current chat route to use the hybrid orchestrator
 */

import { HybridOrchestrator, type SimpleTaskResult } from './hybrid-orchestrator';
import { EnhancedOrchestrator, type EnhancedAgentResult } from './enhanced-orchestrator';
import type { SpreadsheetTools } from './execution-agent';
import type { AgentResult } from './agent-orchestrator';

/**
 * Enhanced tool function that uses hybrid orchestration
 */
export function createHybridAnalysisTool(
  spreadsheetTools: SpreadsheetTools,
  model: string = process.env.LLM_MODEL || 'gpt-4o-mini'
) {
  return {
    description: 'Intelligently analyze spreadsheet requests using hybrid orchestration - automatically routes between simple direct execution and complex multi-agent workflows',
    inputSchema: {
      type: 'object',
      properties: {
        userRequest: {
          type: 'string',
          description: 'The user\'s request for spreadsheet analysis or manipulation'
        },
        useEnhanced: {
          type: 'boolean',
          description: 'Whether to use enhanced orchestration with verification (default: false)',
          default: false
        }
      },
      required: ['userRequest']
    },
    execute: async ({ userRequest, useEnhanced = false }: { userRequest: string; useEnhanced?: boolean }) => {
      try {
        console.log(`[HybridAnalysisTool] Processing: "${userRequest}" with ${useEnhanced ? 'enhanced' : 'hybrid'} orchestration`);
        
        if (useEnhanced) {
          const orchestrator = new EnhancedOrchestrator(spreadsheetTools, model);
          const result = await orchestrator.processBusinessRequest(userRequest, null);
          
          return {
            success: result.success,
            action: 'HYBRID_ANALYSIS_ENHANCED',
            type: 'complex_verified',
            metric: result.metric,
            qualityScore: result.qualityScore,
            verification: {
              isValid: result.verification.isValid,
              confidence: result.verification.confidence,
              issues: result.verification.issues.length,
              recommendations: result.recommendations.length
            },
            summary: result.summary,
            executionSteps: result.executionResults.length,
            successfulSteps: result.executionResults.filter(r => r.success).length,
            message: `Enhanced analysis complete with ${Math.round(result.qualityScore * 100)}% quality score`,
            error: result.error
          };
        } else {
          const orchestrator = new HybridOrchestrator(spreadsheetTools, model);
          const result = await orchestrator.processRequest(userRequest, null);
          
          // Handle both simple and complex results
          if ('action' in result) {
            // Simple task result
            return {
              success: result.success,
              action: 'HYBRID_ANALYSIS_SIMPLE',
              type: 'simple_direct',
              taskAction: result.action,
              message: result.message,
              data: result.data,
              error: result.error
            };
          } else {
            // Complex task result (AgentResult)
            return {
              success: result.success,
              action: 'HYBRID_ANALYSIS_COMPLEX',
              type: 'complex_multiagent',
              metric: result.metric,
              summary: result.summary,
              executionSteps: result.executionResults.length,
              successfulSteps: result.executionResults.filter(r => r.success).length,
              message: `Multi-agent analysis complete for ${result.metric}`,
              error: result.error
            };
          }
        }
      } catch (error) {
        console.error('[HybridAnalysisTool] Failed:', error);
        return {
          success: false,
          action: 'HYBRID_ANALYSIS_ERROR',
          type: 'error',
          message: 'Failed to process hybrid analysis',
          error: error instanceof Error ? error.message : 'Unknown error'
        };
      }
    }
  };
}

/**
 * Example of how to integrate into your existing streamText call
 */
export function createHybridChatTools(
  spreadsheetTools: SpreadsheetTools,
  model: string = process.env.LLM_MODEL || 'gpt-4o-mini'
) {
  return {
    // Your existing tools...
    getSpreadsheetContent: {
      description: 'Get current spreadsheet content including data, structure, and metadata',
      inputSchema: {
        type: 'object',
        properties: {
          includeData: { type: 'boolean', default: true },
          maxRows: { type: 'number', default: 50 },
          maxCols: { type: 'number', default: 20 }
        }
      },
      execute: spreadsheetTools.getSpreadsheetContent
    },
    
    insertFormula: {
      description: 'Insert a formula into a spreadsheet cell',
      inputSchema: {
        type: 'object',
        properties: {
          cellAddress: { type: 'string' },
          formula: { type: 'string' }
        },
        required: ['cellAddress', 'formula']
      },
      execute: spreadsheetTools.insertFormula
    },
    
    insertValues: {
      description: 'Insert values into spreadsheet cells',
      inputSchema: {
        type: 'object',
        properties: {
          startCell: { type: 'string' },
          values: { type: 'array' }
        },
        required: ['startCell', 'values']
      },
      execute: spreadsheetTools.insertValues
    },
    
    // New hybrid analysis tool
    hybridAnalysis: createHybridAnalysisTool(spreadsheetTools, model)
  };
}

/**
 * Decision logic for when to use different orchestration modes
 */
export class OrchestrationRouter {
  /**
   * Determine which orchestration mode to use based on request characteristics
   */
  static determineMode(userRequest: string, spreadsheetData?: any): {
    mode: 'simple' | 'hybrid' | 'enhanced';
    confidence: number;
    reasoning: string;
  } {
    const request = userRequest.toLowerCase();
    
    // Business metrics keywords
    const businessMetrics = ['cac', 'ltv', 'churn', 'roas', 'mrr', 'customer acquisition', 'lifetime value', 'return on ad spend'];
    const hasBusinessMetrics = businessMetrics.some(metric => request.includes(metric));
    
    // Simple operation keywords
    const simpleOps = ['format', 'add column', 'insert formula', 'sum', 'average', 'currency', 'percentage'];
    const hasSimpleOps = simpleOps.some(op => request.includes(op));
    
    // Quality control keywords
    const qualityKeywords = ['verify', 'validate', 'check', 'quality', 'accuracy', 'confidence'];
    const needsQuality = qualityKeywords.some(keyword => request.includes(keyword));
    
    // Complex analysis keywords
    const complexKeywords = ['analyze', 'calculate', 'business', 'metric', 'insights', 'trends'];
    const isComplex = complexKeywords.some(keyword => request.includes(keyword));
    
    // Decision logic
    if (needsQuality || (hasBusinessMetrics && isComplex)) {
      return {
        mode: 'enhanced',
        confidence: 0.9,
        reasoning: 'Request involves business metrics or quality verification requiring enhanced orchestration'
      };
    }
    
    if (hasBusinessMetrics || (isComplex && !hasSimpleOps)) {
      return {
        mode: 'hybrid',
        confidence: 0.8,
        reasoning: 'Request involves business analysis requiring intelligent routing'
      };
    }
    
    if (hasSimpleOps && !isComplex) {
      return {
        mode: 'simple',
        confidence: 0.9,
        reasoning: 'Request is a simple operation suitable for direct execution'
      };
    }
    
    // Default to hybrid for uncertain cases
    return {
      mode: 'hybrid',
      confidence: 0.6,
      reasoning: 'Uncertain request type, using hybrid orchestration for safety'
    };
  }
}

/**
 * Example usage in your chat API route
 */
export function exampleChatIntegration() {
  return `
// In your chat route (app/api/chat/route.ts):

import { HybridOrchestrator } from '@/lib/agents/hybrid-orchestrator';
import { EnhancedOrchestrator } from '@/lib/agents/enhanced-orchestrator';
import { OrchestrationRouter, createHybridChatTools } from '@/lib/agents/integration-example';

export async function POST(req: Request) {
  // ... existing code ...
  
  // Create spreadsheet tools interface
  const spreadsheetTools = {
    getSpreadsheetContent: async (params) => { /* implementation */ },
    insertValues: async (params) => { /* implementation */ },
    insertFormula: async (params) => { /* implementation */ }
  };
  
  // Determine orchestration mode
  const lastUserMessage = messages[messages.length - 1]?.content || '';
  const routingDecision = OrchestrationRouter.determineMode(lastUserMessage, spreadsheetData);
  
  console.log('[Chat] Routing decision:', routingDecision);
  
  // Use hybrid tools for intelligent routing
  const hybridTools = createHybridChatTools(spreadsheetTools, model);
  
  const result = streamText({
    model: openai(model),
    messages: formattedMessages,
    toolChoice: 'auto',
    tools: hybridTools,
    system: getSpreadsheetSystemPrompt(dataDescription) + 
    \`
    
ORCHESTRATION MODE: \${routingDecision.mode.toUpperCase()}
CONFIDENCE: \${Math.round(routingDecision.confidence * 100)}%
REASONING: \${routingDecision.reasoning}

For complex business analysis, use the hybridAnalysis tool with appropriate parameters.
For simple operations, use direct tools (getSpreadsheetContent, insertFormula, etc.).
    \`,
    maxOutputTokens: 2000,
    experimental_telemetry: { isEnabled: true }
  });
  
  return result.toUIMessageStreamResponse();
}
  `;
}

/**
 * Testing helper for orchestration modes
 */
export class OrchestrationTester {
  static async testComplexityRouting(testCases: Array<{ request: string; expected: 'simple' | 'hybrid' | 'enhanced' }>) {
    const results = testCases.map(testCase => {
      const decision = OrchestrationRouter.determineMode(testCase.request);
      return {
        request: testCase.request,
        expected: testCase.expected,
        actual: decision.mode,
        confidence: decision.confidence,
        correct: decision.mode === testCase.expected,
        reasoning: decision.reasoning
      };
    });
    
    const accuracy = results.filter(r => r.correct).length / results.length;
    
    console.log('Orchestration Routing Test Results:');
    console.log(`Accuracy: ${Math.round(accuracy * 100)}%`);
    console.table(results);
    
    return { accuracy, results };
  }
}
`;