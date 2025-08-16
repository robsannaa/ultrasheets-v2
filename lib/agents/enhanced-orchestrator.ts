import { TaskPlannerAgent, type TaskPlan } from './task-planner';
import { ExecutionAgent, type SpreadsheetTools, type StepResult } from './execution-agent';
import { VerificationAgent, type VerificationResult } from './verification-agent';

/**
 * Enhanced agent result with verification details
 */
export interface EnhancedAgentResult {
  success: boolean;
  metric: string;
  plan: TaskPlan;
  executionResults: StepResult[];
  verification: VerificationResult;
  summary: string;
  qualityScore: number;
  recommendations: string[];
  error?: string;
}

/**
 * Enhanced orchestrator with comprehensive verification and quality control
 */
export class EnhancedOrchestrator {
  private taskPlanner: TaskPlannerAgent;
  private executionAgent: ExecutionAgent;
  private verificationAgent: VerificationAgent;

  constructor(
    spreadsheetTools: SpreadsheetTools,
    model: string = 'gpt-4o-mini'
  ) {
    this.taskPlanner = new TaskPlannerAgent(model);
    this.executionAgent = new ExecutionAgent(spreadsheetTools);
    this.verificationAgent = new VerificationAgent(spreadsheetTools, model);
  }

  /**
   * Process business request with enhanced verification workflow
   */
  async processBusinessRequest(
    userRequest: string,
    spreadsheetData: any
  ): Promise<EnhancedAgentResult> {
    try {
      console.log('[EnhancedOrchestrator] Starting enhanced business request processing...');

      // Step 1: Create task plan
      const plan = await this.taskPlanner.createTaskPlan(userRequest, spreadsheetData);
      
      if (plan.confidence < 0.5) {
        return this.buildFailureResult(plan, [], 'Low confidence in task planning', userRequest);
      }

      // Step 2: Execute task plan
      const executionResult = await this.executionAgent.executeTaskPlan(plan);

      // Step 3: Quick validation check
      const quickValidation = await this.verificationAgent.quickValidation(executionResult.results);
      
      if (!quickValidation.passed) {
        console.log('[EnhancedOrchestrator] Quick validation failed, attempting recovery...');
        
        // Attempt recovery with updated plan
        const updatedPlan = await this.taskPlanner.updateTaskPlan(plan, executionResult.results);
        const retryResult = await this.executionAgent.executeTaskPlan(updatedPlan);
        
        // Verify recovery attempt
        const retryValidation = await this.verificationAgent.quickValidation(retryResult.results);
        
        if (retryValidation.passed) {
          return await this.buildSuccessResult(updatedPlan, retryResult, userRequest);
        } else {
          return this.buildFailureResult(updatedPlan, retryResult.results, 'Recovery attempt failed validation', userRequest);
        }
      }

      // Step 4: Comprehensive verification
      return await this.buildSuccessResult(plan, executionResult, userRequest);

    } catch (error) {
      console.error('[EnhancedOrchestrator] Failed to process request:', error);
      
      const fallbackPlan: TaskPlan = {
        metric: 'Unknown',
        steps: [],
        dataRequirements: { requiredColumns: [], assumptions: [], missingData: [] },
        confidence: 0
      };
      
      return this.buildFailureResult(
        fallbackPlan, 
        [], 
        error instanceof Error ? error.message : 'Unknown error',
        userRequest
      );
    }
  }

  /**
   * Build comprehensive success result with verification
   */
  private async buildSuccessResult(
    plan: TaskPlan,
    executionResult: { success: boolean; results: StepResult[]; finalResult?: any; error?: string },
    userRequest: string
  ): Promise<EnhancedAgentResult> {
    // Perform comprehensive verification
    const verification = await this.verificationAgent.verifyExecution(
      plan,
      executionResult.results,
      userRequest
    );

    // Calculate quality score
    const qualityScore = this.calculateQualityScore(verification, executionResult.results);

    // Generate recommendations
    const recommendations = this.verificationAgent.generateRecommendations(verification, plan);

    // Build summary
    const summary = this.buildEnhancedSummary(plan, executionResult, verification, qualityScore);

    return {
      success: executionResult.success && verification.isValid,
      metric: plan.metric,
      plan,
      executionResults: executionResult.results,
      verification,
      summary,
      qualityScore,
      recommendations,
      error: executionResult.error
    };
  }

  /**
   * Build failure result with diagnostic information
   */
  private buildFailureResult(
    plan: TaskPlan,
    executionResults: StepResult[],
    error: string,
    userRequest: string
  ): EnhancedAgentResult {
    const mockVerification: VerificationResult = {
      isValid: false,
      confidence: 0,
      issues: [{
        type: 'calculation_error',
        severity: 'high',
        description: error,
        affectedSteps: [],
        suggestedFix: 'Review input data and request clarity'
      }],
      metrics: {
        completeness: 0,
        accuracy: 0,
        consistency: 0
      },
      recommendations: ['Fix errors and retry the request']
    };

    return {
      success: false,
      metric: plan.metric,
      plan,
      executionResults,
      verification: mockVerification,
      summary: `Failed to process ${plan.metric} calculation: ${error}`,
      qualityScore: 0,
      recommendations: mockVerification.recommendations,
      error
    };
  }

  /**
   * Calculate overall quality score based on verification metrics
   */
  private calculateQualityScore(
    verification: VerificationResult,
    executionResults: StepResult[]
  ): number {
    const { completeness, accuracy, consistency } = verification.metrics;
    
    // Execution success rate
    const successRate = executionResults.length > 0 
      ? executionResults.filter(r => r.success).length / executionResults.length 
      : 0;

    // Issue severity penalty
    const severityPenalty = verification.issues.reduce((penalty, issue) => {
      switch (issue.severity) {
        case 'high': return penalty + 0.3;
        case 'medium': return penalty + 0.1;
        case 'low': return penalty + 0.05;
        default: return penalty;
      }
    }, 0);

    // Weighted quality score
    const baseScore = (
      completeness * 0.3 +
      accuracy * 0.3 +
      consistency * 0.2 +
      successRate * 0.2
    );

    return Math.max(0, Math.min(1, baseScore - severityPenalty));
  }

  /**
   * Build enhanced summary with quality insights
   */
  private buildEnhancedSummary(
    plan: TaskPlan,
    executionResult: { success: boolean; results: StepResult[]; finalResult?: any; error?: string },
    verification: VerificationResult,
    qualityScore: number
  ): string {
    const successfulSteps = executionResult.results.filter(r => r.success).length;
    const totalSteps = executionResult.results.length;
    
    let summary = `${plan.metric} calculation `;
    
    if (executionResult.success && verification.isValid) {
      summary += `completed successfully with ${Math.round(qualityScore * 100)}% quality score. `;
      summary += `${successfulSteps}/${totalSteps} steps executed. `;
      
      if (verification.issues.length > 0) {
        const minorIssues = verification.issues.filter(i => i.severity === 'low').length;
        if (minorIssues > 0) {
          summary += `${minorIssues} minor issues noted for improvement. `;
        }
      }
    } else {
      summary += `completed with issues (${Math.round(qualityScore * 100)}% quality). `;
      summary += `${successfulSteps}/${totalSteps} steps succeeded. `;
      
      const criticalIssues = verification.issues.filter(i => i.severity === 'high').length;
      if (criticalIssues > 0) {
        summary += `${criticalIssues} critical issues require attention. `;
      }
    }

    // Add confidence indicator
    summary += `Verification confidence: ${Math.round(verification.confidence * 100)}%.`;

    return summary;
  }

  /**
   * Get processing statistics for monitoring
   */
  getProcessingStats(): {
    averageQualityScore: number;
    verificationStats: {
      issuesFound: number;
      criticalIssues: number;
      averageConfidence: number;
    };
  } {
    // In a real implementation, you'd track these metrics over time
    return {
      averageQualityScore: 0.85,
      verificationStats: {
        issuesFound: 0,
        criticalIssues: 0,
        averageConfidence: 0.8
      }
    };
  }

  /**
   * Validate business metric result against known patterns
   */
  async validateMetricResult(
    metric: string,
    result: any,
    inputData: any
  ): Promise<{
    isValid: boolean;
    confidence: number;
    issues: string[];
  }> {
    return await this.verificationAgent.validateBusinessMetric(metric, result, inputData);
  }
}