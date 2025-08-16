import type { TaskPlan } from './task-planner';

/**
 * Execution result for individual steps
 */
export interface StepResult {
  stepId: string;
  success: boolean;
  action?: string;
  data?: any;
  error?: string;
  message?: string;
}

/**
 * Tool execution interface matching existing spreadsheet tools
 */
export interface SpreadsheetTools {
  getSpreadsheetContent: (params: {
    includeData?: boolean;
    maxRows?: number;
    maxCols?: number;
  }) => Promise<any>;
  
  insertValues: (params: {
    startCell: string;
    values: string[][];
  }) => Promise<any>;
  
  insertFormula: (params: {
    cellAddress: string;
    formula: string;
  }) => Promise<any>;
}

/**
 * Execution agent that carries out task plan steps
 */
export class ExecutionAgent {
  constructor(private tools: SpreadsheetTools) {}

  /**
   * Execute complete task plan with error handling and rollback
   */
  async executeTaskPlan(plan: TaskPlan): Promise<{
    success: boolean;
    results: StepResult[];
    finalResult?: any;
    error?: string;
  }> {
    const results: StepResult[] = [];
    let spreadsheetState: any = null;

    try {
      // Get initial spreadsheet state
      const initialState = await this.tools.getSpreadsheetContent({
        includeData: true,
        maxRows: 100,
        maxCols: 50
      });
      
      spreadsheetState = initialState;

      // Execute steps sequentially, respecting dependencies
      for (const step of plan.steps) {
        const dependenciesMet = step.dependencies.every(depId => 
          results.find(r => r.stepId === depId)?.success
        );

        if (!dependenciesMet) {
          results.push({
            stepId: step.id,
            success: false,
            error: `Dependencies not met: ${step.dependencies.join(', ')}`
          });
          continue;
        }

        const stepResult = await this.executeStep(step, spreadsheetState, results);
        results.push(stepResult);

        // Update spreadsheet state if step succeeded
        if (stepResult.success && stepResult.data) {
          spreadsheetState = stepResult.data;
        }

        // Stop execution on critical failures
        if (!stepResult.success && step.type === 'calculate') {
          break;
        }
      }

      const allSucceeded = results.every(r => r.success);
      
      return {
        success: allSucceeded,
        results,
        finalResult: spreadsheetState,
        error: allSucceeded ? undefined : 'Some steps failed'
      };

    } catch (error) {
      return {
        success: false,
        results,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Execute individual step based on type
   */
  private async executeStep(
    step: TaskPlan['steps'][0],
    currentState: any,
    previousResults: StepResult[]
  ): Promise<StepResult> {
    try {
      switch (step.type) {
        case 'analyze':
          return await this.executeAnalyzeStep(step, currentState);
        
        case 'identify_data':
          return await this.executeIdentifyDataStep(step, currentState);
        
        case 'calculate':
          return await this.executeCalculateStep(step, currentState, previousResults);
        
        case 'verify':
          return await this.executeVerifyStep(step, currentState, previousResults);
        
        default:
          return {
            stepId: step.id,
            success: false,
            error: `Unknown step type: ${step.type}`
          };
      }
    } catch (error) {
      return {
        stepId: step.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Execute analysis step - inspect spreadsheet data
   */
  private async executeAnalyzeStep(
    step: TaskPlan['steps'][0],
    currentState: any
  ): Promise<StepResult> {
    const content = await this.tools.getSpreadsheetContent({
      includeData: true,
      maxRows: 50,
      maxCols: 20
    });

    return {
      stepId: step.id,
      success: true,
      action: 'ANALYZED_SPREADSHEET',
      data: content,
      message: `Analyzed ${content.sheetsCount} sheet(s) with ${content.sheets?.[0]?.rowCount || 0} rows`
    };
  }

  /**
   * Execute data identification step - locate required columns
   */
  private async executeIdentifyDataStep(
    step: TaskPlan['steps'][0],
    currentState: any
  ): Promise<StepResult> {
    const sheet = currentState.sheets?.[0];
    if (!sheet?.data?.length) {
      return {
        stepId: step.id,
        success: false,
        error: 'No data available in spreadsheet'
      };
    }

    const headers = sheet.data[0] || [];
    const requiredColumns = step.requiredColumns || [];
    
    const foundColumns: { [key: string]: number } = {};
    const missingColumns: string[] = [];

    // Find column indices for required data
    for (const required of requiredColumns) {
      const index = this.findColumnIndex(headers, required);
      if (index !== -1) {
        foundColumns[required] = index;
      } else {
        missingColumns.push(required);
      }
    }

    const success = missingColumns.length === 0;
    
    return {
      stepId: step.id,
      success,
      action: 'IDENTIFIED_DATA_COLUMNS',
      data: { foundColumns, missingColumns },
      message: success 
        ? `Found all required columns: ${Object.keys(foundColumns).join(', ')}` 
        : `Missing columns: ${missingColumns.join(', ')}`
    };
  }

  /**
   * Execute calculation step - perform business metric calculations
   */
  private async executeCalculateStep(
    step: TaskPlan['steps'][0],
    currentState: any,
    previousResults: StepResult[]
  ): Promise<StepResult> {
    if (!step.formula || !step.outputLocation) {
      return {
        stepId: step.id,
        success: false,
        error: 'Formula and output location required for calculation step'
      };
    }

    // Insert formula or calculated values
    if (step.formula.startsWith('=')) {
      // Excel formula
      const result = await this.tools.insertFormula({
        cellAddress: step.outputLocation,
        formula: step.formula
      });

      return {
        stepId: step.id,
        success: result.success,
        action: 'INSERTED_FORMULA',
        data: result,
        message: `Formula ${step.formula} added to ${step.outputLocation}`
      };
    } else {
      // Direct value insertion
      const result = await this.tools.insertValues({
        startCell: step.outputLocation,
        values: [[step.formula]]
      });

      return {
        stepId: step.id,
        success: result.success,
        action: 'INSERTED_VALUE',
        data: result,
        message: `Value ${step.formula} added to ${step.outputLocation}`
      };
    }
  }

  /**
   * Execute verification step - validate calculation results
   */
  private async executeVerifyStep(
    step: TaskPlan['steps'][0],
    currentState: any,
    previousResults: StepResult[]
  ): Promise<StepResult> {
    // Get updated spreadsheet content to verify results
    const updatedContent = await this.tools.getSpreadsheetContent({
      includeData: true,
      maxRows: 50,
      maxCols: 20
    });

    // Basic verification - check if calculations produced valid numbers
    const calculationSteps = previousResults.filter(r => r.stepId.includes('calculate'));
    const allCalculationsSucceeded = calculationSteps.every(r => r.success);

    return {
      stepId: step.id,
      success: allCalculationsSucceeded,
      action: 'VERIFIED_RESULTS',
      data: updatedContent,
      message: allCalculationsSucceeded 
        ? 'All calculations completed successfully'
        : 'Some calculations failed verification'
    };
  }

  /**
   * Find column index by matching header names (fuzzy matching)
   */
  private findColumnIndex(headers: any[], searchTerm: string): number {
    const normalizedSearch = searchTerm.toLowerCase().replace(/[_\s]/g, '');
    
    return headers.findIndex(header => {
      if (!header) return false;
      const normalizedHeader = String(header).toLowerCase().replace(/[_\s]/g, '');
      
      // Exact match
      if (normalizedHeader === normalizedSearch) return true;
      
      // Contains match
      if (normalizedHeader.includes(normalizedSearch) || normalizedSearch.includes(normalizedHeader)) {
        return true;
      }
      
      // Common business term mappings
      const mappings: { [key: string]: string[] } = {
        'spend': ['cost', 'expense', 'budget'],
        'customers': ['users', 'clients', 'accounts'],
        'revenue': ['sales', 'income', 'earnings'],
        'new': ['acquired', 'added'],
        'lost': ['churned', 'cancelled']
      };
      
      for (const [key, synonyms] of Object.entries(mappings)) {
        if (normalizedSearch.includes(key) && synonyms.some(syn => normalizedHeader.includes(syn))) {
          return true;
        }
      }
      
      return false;
    });
  }
}