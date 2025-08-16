import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import type { TaskPlan } from './task-planner';
import type { StepResult, SpreadsheetTools } from './execution-agent';

/**
 * Verification result schema
 */
const verificationResultSchema = z.object({
  isValid: z.boolean().describe('Whether the execution results are valid'),
  confidence: z.number().min(0).max(1).describe('Confidence in verification'),
  issues: z.array(z.object({
    type: z.enum(['calculation_error', 'data_quality', 'formula_error', 'missing_data']),
    severity: z.enum(['low', 'medium', 'high']),
    description: z.string(),
    affectedSteps: z.array(z.string()),
    suggestedFix: z.string().optional()
  })).describe('Issues found during verification'),
  metrics: z.object({
    completeness: z.number().min(0).max(1).describe('How complete the results are'),
    accuracy: z.number().min(0).max(1).describe('Estimated accuracy of calculations'),
    consistency: z.number().min(0).max(1).describe('Internal consistency of results')
  }).describe('Quality metrics'),
  recommendations: z.array(z.string()).describe('Recommended next steps or improvements')
});

export type VerificationResult = z.infer<typeof verificationResultSchema>;

/**
 * Quality control agent that verifies execution results and provides recommendations
 */
export class VerificationAgent {
  constructor(
    private tools: SpreadsheetTools,
    private model: string = 'gpt-4o-mini'
  ) {}

  /**
   * Comprehensive verification of task execution results
   */
  async verifyExecution(
    plan: TaskPlan,
    executionResults: StepResult[],
    originalRequest: string
  ): Promise<VerificationResult> {
    try {
      // Get current spreadsheet state for verification
      const currentState = await this.tools.getSpreadsheetContent({
        includeData: true,
        maxRows: 100,
        maxCols: 50
      });

      // Analyze execution results
      const executionSummary = this.buildExecutionSummary(plan, executionResults);
      
      const result = await generateObject({
        model: openai(this.model),
        schema: verificationResultSchema,
        prompt: `
You are a quality control specialist verifying the execution of a business metric calculation.

ORIGINAL REQUEST: "${originalRequest}"

TASK PLAN:
${JSON.stringify(plan, null, 2)}

EXECUTION RESULTS:
${executionSummary}

CURRENT SPREADSHEET STATE:
${JSON.stringify(currentState, null, 2)}

VERIFICATION CHECKLIST:
1. Did all critical steps execute successfully?
2. Are the calculated values reasonable for the business metric?
3. Do formulas reference the correct data ranges?
4. Are there any data quality issues (missing values, outliers)?
5. Is the output properly formatted and placed?
6. Does the result answer the original user request?

QUALITY METRICS TO ASSESS:
- Completeness: How much of the plan was successfully executed
- Accuracy: Whether calculations appear correct based on available data
- Consistency: Internal logical consistency of results

Provide detailed verification with specific issues and actionable recommendations.
        `
      });

      return result.object;
      
    } catch (error) {
      console.error('[VerificationAgent] Verification failed:', error);
      
      return {
        isValid: false,
        confidence: 0,
        issues: [{
          type: 'calculation_error',
          severity: 'high',
          description: `Verification process failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
          affectedSteps: [],
          suggestedFix: 'Review the execution logs and retry the verification process'
        }],
        metrics: {
          completeness: 0,
          accuracy: 0,
          consistency: 0
        },
        recommendations: ['Fix verification errors before proceeding']
      };
    }
  }

  /**
   * Quick validation of critical execution steps
   */
  async quickValidation(executionResults: StepResult[]): Promise<{
    passed: boolean;
    criticalErrors: string[];
    warnings: string[];
  }> {
    const criticalErrors: string[] = [];
    const warnings: string[] = [];

    // Check for failed calculation steps
    const calculationSteps = executionResults.filter(r => r.stepId.includes('calculate'));
    const failedCalculations = calculationSteps.filter(r => !r.success);
    
    if (failedCalculations.length > 0) {
      criticalErrors.push(`${failedCalculations.length} calculation steps failed`);
    }

    // Check for missing data issues
    const dataSteps = executionResults.filter(r => r.stepId.includes('identify'));
    const dataIssues = dataSteps.filter(r => !r.success);
    
    if (dataIssues.length > 0) {
      warnings.push(`${dataIssues.length} data identification issues found`);
    }

    // Check execution completeness
    const totalSteps = executionResults.length;
    const successfulSteps = executionResults.filter(r => r.success).length;
    const completionRate = totalSteps > 0 ? successfulSteps / totalSteps : 0;
    
    if (completionRate < 0.8) {
      warnings.push(`Low completion rate: ${Math.round(completionRate * 100)}%`);
    }

    return {
      passed: criticalErrors.length === 0,
      criticalErrors,
      warnings
    };
  }

  /**
   * Validate business metric calculations against known ranges/patterns
   */
  async validateBusinessMetric(
    metric: string,
    calculatedValue: any,
    inputData: any
  ): Promise<{
    isReasonable: boolean;
    issues: string[];
    confidence: number;
  }> {
    const issues: string[] = [];
    let confidence = 0.8;

    // Define reasonable ranges for common business metrics
    const metricRanges: { [key: string]: { min: number; max: number; unit: string } } = {
      'Customer Acquisition Cost': { min: 1, max: 10000, unit: 'currency' },
      'Customer Lifetime Value': { min: 10, max: 100000, unit: 'currency' },
      'Churn Rate': { min: 0, max: 1, unit: 'percentage' },
      'Return on Ad Spend': { min: 0.1, max: 20, unit: 'ratio' },
      'Monthly Recurring Revenue': { min: 0, max: 10000000, unit: 'currency' }
    };

    const range = metricRanges[metric];
    if (!range) {
      issues.push(`Unknown metric: ${metric}`);
      confidence = 0.5;
      return { isReasonable: true, issues, confidence };
    }

    // Check if calculated value is within reasonable range
    const numericValue = parseFloat(calculatedValue);
    if (isNaN(numericValue)) {
      issues.push('Calculated value is not numeric');
      confidence = 0.2;
      return { isReasonable: false, issues, confidence };
    }

    if (numericValue < range.min || numericValue > range.max) {
      issues.push(`Value ${numericValue} outside reasonable range [${range.min}, ${range.max}] for ${metric}`);
      confidence = 0.4;
    }

    // Additional metric-specific validations
    if (metric === 'Churn Rate' && (numericValue < 0 || numericValue > 1)) {
      issues.push('Churn rate should be between 0 and 1');
    }

    if (metric === 'Return on Ad Spend' && numericValue < 0) {
      issues.push('ROAS cannot be negative');
    }

    return {
      isReasonable: issues.length === 0,
      issues,
      confidence
    };
  }

  /**
   * Build execution summary for verification prompt
   */
  private buildExecutionSummary(plan: TaskPlan, results: StepResult[]): string {
    const summary = results.map(result => {
      const step = plan.steps.find(s => s.id === result.stepId);
      return `
Step: ${result.stepId} (${step?.type || 'unknown'})
Status: ${result.success ? 'SUCCESS' : 'FAILED'}
${result.error ? `Error: ${result.error}` : ''}
${result.message ? `Message: ${result.message}` : ''}
${result.data ? `Data: ${JSON.stringify(result.data).slice(0, 200)}...` : ''}
      `.trim();
    }).join('\n\n');

    const successCount = results.filter(r => r.success).length;
    const totalCount = results.length;
    
    return `
EXECUTION SUMMARY:
Total Steps: ${totalCount}
Successful: ${successCount}
Failed: ${totalCount - successCount}
Completion Rate: ${Math.round((successCount / totalCount) * 100)}%

STEP DETAILS:
${summary}
    `.trim();
  }

  /**
   * Generate improvement recommendations based on verification results
   */
  generateRecommendations(
    verificationResult: VerificationResult,
    plan: TaskPlan
  ): string[] {
    const recommendations: string[] = [];

    // Based on completeness
    if (verificationResult.metrics.completeness < 0.8) {
      recommendations.push('Consider re-executing failed steps with updated parameters');
    }

    // Based on accuracy
    if (verificationResult.metrics.accuracy < 0.7) {
      recommendations.push('Verify input data quality and calculation formulas');
    }

    // Based on issues
    const highSeverityIssues = verificationResult.issues.filter(i => i.severity === 'high');
    if (highSeverityIssues.length > 0) {
      recommendations.push('Address high-severity issues before proceeding');
    }

    // Based on metric type
    if (plan.metric.includes('Churn') && verificationResult.metrics.accuracy < 0.8) {
      recommendations.push('Consider analyzing churn by customer segments for more insights');
    }

    if (plan.metric.includes('CAC') && verificationResult.isValid) {
      recommendations.push('Calculate CAC payback period and LTV:CAC ratio for complete analysis');
    }

    return recommendations.length > 0 ? recommendations : verificationResult.recommendations;
  }
}