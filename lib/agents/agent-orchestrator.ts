import { TaskPlannerAgent, type TaskPlan } from './task-planner';
import { ExecutionAgent, type SpreadsheetTools, type StepResult } from './execution-agent';

/**
 * High-level agent orchestrator result
 */
export interface AgentResult {
  success: boolean;
  metric: string;
  plan: TaskPlan;
  executionResults: StepResult[];
  summary: string;
  error?: string;
}

/**
 * Agent orchestrator that coordinates task planning and execution
 * Implements the Orchestrator-Worker pattern for spreadsheet automation
 */
export class AgentOrchestrator {
  private taskPlanner: TaskPlannerAgent;
  private executionAgent: ExecutionAgent;

  constructor(
    spreadsheetTools: SpreadsheetTools,
    model: string =  process.env.LLM_MODEL || 'gpt-4o-mini'
  ) {
    this.taskPlanner = new TaskPlannerAgent(model);
    this.executionAgent = new ExecutionAgent(spreadsheetTools);
  }

  /**
   * Process high-level business request and execute complete workflow
   */
  async processBusinessRequest(
    userRequest: string,
    spreadsheetData: any
  ): Promise<AgentResult> {
    try {
      // Step 1: Create task plan
      console.log('[AgentOrchestrator] Creating task plan...');
      const plan = await this.taskPlanner.createTaskPlan(userRequest, spreadsheetData);
      
      if (plan.confidence < 0.5) {
        return {
          success: false,
          metric: plan.metric,
          plan,
          executionResults: [],
          summary: 'Task planning failed due to insufficient data or unclear request',
          error: `Low confidence (${plan.confidence}) in task decomposition. Missing data: ${plan.dataRequirements.missingData.join(', ')}`
        };
      }

      // Step 2: Execute task plan
      console.log('[AgentOrchestrator] Executing task plan...');
      const executionResult = await this.executionAgent.executeTaskPlan(plan);

      // Step 3: Handle failures and retry if needed
      if (!executionResult.success) {
        console.log('[AgentOrchestrator] Execution failed, attempting recovery...');
        const updatedPlan = await this.taskPlanner.updateTaskPlan(plan, executionResult.results);
        
        if (updatedPlan.steps.length > plan.steps.length) {
          // Try with updated plan
          const retryResult = await this.executionAgent.executeTaskPlan(updatedPlan);
          return this.buildResult(updatedPlan, retryResult, userRequest);
        }
      }

      return this.buildResult(plan, executionResult, userRequest);

    } catch (error) {
      console.error('[AgentOrchestrator] Failed to process request:', error);
      
      return {
        success: false,
        metric: 'Unknown',
        plan: {
          metric: 'Unknown',
          steps: [],
          dataRequirements: { requiredColumns: [], assumptions: [], missingData: [] },
          confidence: 0
        },
        executionResults: [],
        summary: 'Failed to process business request',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Build final result with summary and recommendations
   */
  private buildResult(
    plan: TaskPlan,
    executionResult: { success: boolean; results: StepResult[]; finalResult?: any; error?: string },
    userRequest: string
  ): AgentResult {
    const successfulSteps = executionResult.results.filter(r => r.success);
    const failedSteps = executionResult.results.filter(r => !r.success);

    // Generate summary
    let summary = `${plan.metric} calculation `;
    if (executionResult.success) {
      summary += `completed successfully. ${successfulSteps.length} steps executed.`;
    } else {
      summary += `partially completed. ${successfulSteps.length}/${executionResult.results.length} steps succeeded.`;
    }

    return {
      success: executionResult.success,
      metric: plan.metric,
      plan,
      executionResults: executionResult.results,
      summary,
      error: executionResult.error
    };
  }
}