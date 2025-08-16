import { openai } from '@ai-sdk/openai';
import { generateObject } from 'ai';
import { z } from 'zod';

/**
 * Task decomposition schema for business metric calculations
 */
const taskPlanSchema = z.object({
  metric: z.string().describe('Business metric being calculated (e.g., CAC, LTV, Churn Rate)'),
  steps: z.array(z.object({
    id: z.string(),
    type: z.enum(['analyze', 'identify_data', 'calculate', 'verify']),
    description: z.string(),
    dependencies: z.array(z.string()).default([]),
    requiredColumns: z.array(z.string()).optional(),
    formula: z.string().optional(),
    outputLocation: z.string().optional()
  })),
  dataRequirements: z.object({
    requiredColumns: z.array(z.string()),
    assumptions: z.array(z.string()),
    missingData: z.array(z.string()).default([])
  }),
  confidence: z.number().min(0).max(1).describe('Confidence in task decomposition')
});

export type TaskPlan = z.infer<typeof taskPlanSchema>;

/**
 * Business metrics knowledge base with calculation formulas
 */
const BUSINESS_METRICS = {
  CAC: {
    name: 'Customer Acquisition Cost',
    formula: 'Total Marketing Spend / Number of New Customers',
    requiredData: ['marketing_spend', 'new_customers'],
    variations: ['CAC by Channel', 'Blended CAC', 'Paid CAC']
  },
  LTV: {
    name: 'Customer Lifetime Value',
    formula: 'Average Revenue Per Customer * Customer Lifespan',
    requiredData: ['revenue_per_customer', 'customer_lifespan'],
    variations: ['Cohort LTV', 'Predictive LTV']
  },
  CHURN_RATE: {
    name: 'Churn Rate',
    formula: 'Lost Customers / Total Customers at Start of Period',
    requiredData: ['lost_customers', 'total_customers'],
    variations: ['Monthly Churn', 'Annual Churn', 'Revenue Churn']
  },
  ROAS: {
    name: 'Return on Ad Spend',
    formula: 'Revenue from Ads / Ad Spend',
    requiredData: ['ad_revenue', 'ad_spend'],
    variations: ['ROAS by Channel', 'Blended ROAS']
  },
  MRR: {
    name: 'Monthly Recurring Revenue',
    formula: 'Sum of Monthly Subscription Revenue',
    requiredData: ['subscription_revenue'],
    variations: ['Net MRR', 'Gross MRR', 'MRR Growth Rate']
  }
} as const;

/**
 * Task planner agent that decomposes high-level business requests
 */
export class TaskPlannerAgent {
  constructor(private model: string =  process.env.LLM_MODEL || 'gpt-4o-mini') {}

  /**
   * Analyze user request and create detailed execution plan
   */
  async createTaskPlan(
    userRequest: string,
    spreadsheetData: any
  ): Promise<TaskPlan> {
    const businessMetricsContext = Object.entries(BUSINESS_METRICS)
      .map(([key, metric]) => `${key}: ${metric.name} = ${metric.formula}`)
      .join('\n');

    const dataContext = this.analyzeSpreadsheetData(spreadsheetData);

    const result = await generateObject({
      model: openai(this.model),
      schema: taskPlanSchema,
      prompt: `
You are a business metrics expert. Analyze this user request and create a detailed execution plan.

USER REQUEST: "${userRequest}"

AVAILABLE BUSINESS METRICS:
${businessMetricsContext}

CURRENT SPREADSHEET DATA:
${dataContext}

Create a step-by-step plan to fulfill this request. Consider:
1. What business metric is being requested?
2. What data is available in the spreadsheet?
3. What calculations are needed?
4. Where should results be placed?
5. What validation is required?

Be specific about column references, formulas, and output locations.
If data is missing, note it in missingData array.
Include confidence score based on data completeness.
      `
    });

    return result.object;
  }

  /**
   * Analyze spreadsheet structure for context
   */
  private analyzeSpreadsheetData(spreadsheetData: any): string {
    if (!spreadsheetData?.sheets?.length) {
      return 'No spreadsheet data available';
    }

    const sheet = spreadsheetData.sheets[0];
    const headers = sheet.data?.[0] || [];
    const sampleData = sheet.data?.slice(1, 3) || [];

    return `
Sheet: ${sheet.name}
Headers: ${headers.join(', ')}
Rows: ${sheet.rowCount}
Columns: ${sheet.colCount}
Sample Data: ${JSON.stringify(sampleData)}
    `.trim();
  }

  /**
   * Update task plan based on execution results
   */
  async updateTaskPlan(
    currentPlan: TaskPlan,
    executionResults: Array<{ stepId: string; success: boolean; error?: string }>
  ): Promise<TaskPlan> {
    const failedSteps = executionResults.filter(r => !r.success);
    
    if (failedSteps.length === 0) {
      return currentPlan; // All steps succeeded
    }

    // Re-plan failed steps
    const result = await generateObject({
      model: openai(this.model),
      schema: taskPlanSchema,
      prompt: `
Original plan had ${failedSteps.length} failed steps:
${failedSteps.map(s => `${s.stepId}: ${s.error}`).join('\n')}

Original Plan: ${JSON.stringify(currentPlan, null, 2)}

Update the plan to handle these failures. Suggest alternative approaches or additional steps.
      `
    });

    return result.object;
  }
}