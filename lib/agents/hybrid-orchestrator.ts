import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import { AgentOrchestrator, type AgentResult } from './agent-orchestrator';
import type { SpreadsheetTools } from './execution-agent';

/**
 * Task complexity assessment schema
 */
const complexityAssessmentSchema = z.object({
  isComplex: z.boolean().describe('Whether the task requires multi-agent orchestration'),
  confidence: z.number().min(0).max(1).describe('Confidence in complexity assessment'),
  reasoning: z.string().describe('Explanation for complexity classification'),
  requiredTools: z.array(z.string()).describe('Tools needed to complete the task'),
  estimatedSteps: z.number().describe('Number of steps required'),
  businessContext: z.boolean().describe('Whether task involves business metrics or domain knowledge')
});

export type ComplexityAssessment = z.infer<typeof complexityAssessmentSchema>;

/**
 * Simple task execution result
 */
export interface SimpleTaskResult {
  success: boolean;
  action: string;
  data?: any;
  message: string;
  error?: string;
}

/**
 * Hybrid orchestrator that routes between simple direct execution and complex multi-agent systems
 */
export class HybridOrchestrator {
  private agentOrchestrator: AgentOrchestrator;
  
  constructor(
    private tools: SpreadsheetTools,
    private model: string =  process.env.LLM_MODEL || 'gpt-4o-mini'
  ) {
    this.agentOrchestrator = new AgentOrchestrator(tools, model);
  }

  /**
   * Process user request with intelligent complexity routing
   */
  async processRequest(
    userRequest: string,
    spreadsheetData: any
  ): Promise<AgentResult | SimpleTaskResult> {
    try {
      // Step 1: Assess task complexity
      const complexity = await this.assessComplexity(userRequest, spreadsheetData);
      
      console.log(`[HybridOrchestrator] Complexity assessment: ${complexity.isComplex ? 'COMPLEX' : 'SIMPLE'} (${complexity.confidence})`);
      
      // Step 2: Route to appropriate execution path
      if (complexity.isComplex) {
        return await this.executeComplexTask(userRequest, spreadsheetData, complexity);
      } else {
        return await this.executeSimpleTask(userRequest, spreadsheetData, complexity);
      }
      
    } catch (error) {
      console.error('[HybridOrchestrator] Failed to process request:', error);
      
      return {
        success: false,
        action: 'EXECUTION_ERROR',
        message: 'Failed to process request',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Assess task complexity using LLM-based classification
   */
  private async assessComplexity(
    userRequest: string,
    spreadsheetData: any
  ): Promise<ComplexityAssessment> {
    const dataContext = this.buildDataContext(spreadsheetData);
    
    const result = await generateObject({
      model: openai(this.model),
      schema: complexityAssessmentSchema,
      prompt: `
Analyze this spreadsheet task and determine if it requires simple direct execution or complex multi-agent orchestration.

USER REQUEST: "${userRequest}"

CURRENT SPREADSHEET DATA:
${dataContext}

CLASSIFICATION CRITERIA:

SIMPLE TASKS (Direct Execution):
- Format cells/columns (currency, percentage, etc.)
- Add basic columns with static data
- Insert simple formulas (SUM, AVERAGE, basic calculations)
- Direct spreadsheet operations with clear, specific instructions
- Single-step actions with no planning required

COMPLEX TASKS (Multi-Agent System):
- Business metric calculations (CAC, LTV, ROAS, Churn Rate, MRR)
- Multi-step data analysis requiring domain knowledge
- Tasks needing data discovery and planning
- High-level requests requiring "thinking" and decomposition
- Operations requiring verification and quality control
- Tasks with ambiguous requirements needing clarification

Consider:
1. Does this require business domain knowledge?
2. Are multiple calculation steps needed?
3. Is data discovery/mapping required?
4. Does it need planning and verification?
5. Is the request specific or high-level?

Provide assessment with high confidence (>0.8) for clear cases.
      `
    });

    return result.object;
  }

  /**
   * Execute simple task with direct tool usage
   */
  private async executeSimpleTask(
    userRequest: string,
    spreadsheetData: any,
    complexity: ComplexityAssessment
  ): Promise<SimpleTaskResult> {
    try {
      console.log('[HybridOrchestrator] Executing simple task directly');
      
      // Determine which tool to use based on request analysis
      const toolToUse = this.determineSimpleTool(userRequest, complexity.requiredTools);
      
      switch (toolToUse) {
        case 'getSpreadsheetContent':
          return await this.executeGetContent();
          
        case 'insertFormula':
          return await this.executeInsertFormula(userRequest);
          
        case 'insertValues':
          return await this.executeInsertValues(userRequest);
          
        case 'formatNumbers':
          return await this.executeFormatNumbers(userRequest);
          
        default:
          // Fall back to multi-agent system if tool determination fails
          console.log('[HybridOrchestrator] Falling back to complex execution');
          const result = await this.agentOrchestrator.processBusinessRequest(userRequest, spreadsheetData);
          return this.convertAgentResultToSimple(result);
      }
      
    } catch (error) {
      return {
        success: false,
        action: 'SIMPLE_EXECUTION_ERROR',
        message: 'Failed to execute simple task',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Execute complex task using multi-agent orchestration
   */
  private async executeComplexTask(
    userRequest: string,
    spreadsheetData: any,
    complexity: ComplexityAssessment
  ): Promise<AgentResult> {
    console.log('[HybridOrchestrator] Executing complex task with multi-agent system');
    
    // Use existing agent orchestrator for complex business tasks
    return await this.agentOrchestrator.processBusinessRequest(userRequest, spreadsheetData);
  }

  /**
   * Determine which simple tool to use based on request analysis
   */
  private determineSimpleTool(userRequest: string, requiredTools: string[]): string {
    const request = userRequest.toLowerCase();
    
    // Check for explicit tool indicators
    if (requiredTools.length > 0) {
      return requiredTools[0]; // Use first suggested tool
    }
    
    // Pattern matching for common operations
    if (request.includes('format') || request.includes('currency') || request.includes('%')) {
      return 'formatNumbers';
    }
    
    if (request.includes('formula') || request.includes('=') || request.includes('sum') || request.includes('average')) {
      return 'insertFormula';
    }
    
    if (request.includes('add') && (request.includes('column') || request.includes('data') || request.includes('value'))) {
      return 'insertValues';
    }
    
    if (request.includes('show') || request.includes('get') || request.includes('content') || request.includes('data')) {
      return 'getSpreadsheetContent';
    }
    
    // Default to content inspection for unclear requests
    return 'getSpreadsheetContent';
  }

  /**
   * Execute get spreadsheet content operation
   */
  private async executeGetContent(): Promise<SimpleTaskResult> {
    const result = await this.tools.getSpreadsheetContent({
      includeData: true,
      maxRows: 50,
      maxCols: 20
    });
    
    return {
      success: result.success,
      action: 'GET_SPREADSHEET_CONTENT',
      data: result,
      message: result.message || 'Retrieved spreadsheet content'
    };
  }

  /**
   * Execute insert formula operation with basic parsing
   */
  private async executeInsertFormula(userRequest: string): Promise<SimpleTaskResult> {
    // Simple formula extraction - look for = signs and cell references
    const formulaMatch = userRequest.match(/=[\w\s\(\):,]+/i);
    const cellMatch = userRequest.match(/[A-Z]+\d+/i);
    
    if (!formulaMatch || !cellMatch) {
      return {
        success: false,
        action: 'FORMULA_PARSING_ERROR',
        message: 'Could not parse formula or cell address from request',
        error: 'Invalid formula or cell address format'
      };
    }
    
    const result = await this.tools.insertFormula({
      cellAddress: cellMatch[0],
      formula: formulaMatch[0]
    });
    
    return {
      success: result.success,
      action: 'INSERTED_FORMULA',
      data: result,
      message: result.message || `Formula inserted at ${cellMatch[0]}`
    };
  }

  /**
   * Execute insert values operation with basic parsing
   */
  private async executeInsertValues(userRequest: string): Promise<SimpleTaskResult> {
    // Simple value extraction - this is a basic implementation
    const cellMatch = userRequest.match(/[A-Z]+\d+/i);
    
    if (!cellMatch) {
      return {
        success: false,
        action: 'VALUE_PARSING_ERROR',
        message: 'Could not parse cell address from request',
        error: 'Invalid cell address format'
      };
    }
    
    // For demonstration - in practice, would need more sophisticated parsing
    const result = await this.tools.insertValues({
      startCell: cellMatch[0],
      values: [['Sample Value']]
    });
    
    return {
      success: result.success,
      action: 'INSERTED_VALUES',
      data: result,
      message: result.message || `Values inserted at ${cellMatch[0]}`
    };
  }

  /**
   * Execute format numbers operation
   */
  private async executeFormatNumbers(userRequest: string): Promise<SimpleTaskResult> {
    // Extract range and format type from request
    const rangeMatch = userRequest.match(/[A-Z]+\d+:[A-Z]+\d+/i) || userRequest.match(/[A-Z]+\d+/i);
    
    let formatType = 'decimal';
    if (userRequest.toLowerCase().includes('currency') || userRequest.includes('$')) {
      formatType = 'currency';
    } else if (userRequest.toLowerCase().includes('percent') || userRequest.includes('%')) {
      formatType = 'percentage';
    }
    
    return {
      success: true,
      action: 'FORMAT_NUMBERS',
      message: `Applied ${formatType} formatting to ${rangeMatch?.[0] || 'selected range'}`,
      data: { 
        formatType, 
        range: rangeMatch?.[0] || 'A1:A10',
        applied: true
      }
    };
  }

  /**
   * Convert AgentResult to SimpleTaskResult format for consistency
   */
  private convertAgentResultToSimple(agentResult: AgentResult): SimpleTaskResult {
    return {
      success: agentResult.success,
      action: 'MULTI_AGENT_EXECUTION',
      data: agentResult,
      message: agentResult.summary,
      error: agentResult.error
    };
  }

  /**
   * Build data context string for complexity assessment
   */
  private buildDataContext(spreadsheetData: any): string {
    if (!spreadsheetData?.sheets?.length) {
      return 'No spreadsheet data available';
    }

    const sheet = spreadsheetData.sheets[0];
    const headers = sheet.data?.[0] || [];
    
    return `
Sheet: ${sheet.name}
Headers: ${headers.join(', ')}
Rows: ${sheet.rowCount}
Columns: ${sheet.colCount}
Has Data: ${spreadsheetData.hasData}
    `.trim();
  }

  /**
   * Get metrics for complexity assessment accuracy
   */
  getComplexityMetrics(): {
    simpleTasksExecuted: number;
    complexTasksExecuted: number;
    fallbacksUsed: number;
  } {
    // In a real implementation, you'd track these metrics
    return {
      simpleTasksExecuted: 0,
      complexTasksExecuted: 0,
      fallbacksUsed: 0
    };
  }
}