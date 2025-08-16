/**
 * Agent-based workflow system for spreadsheet automation
 * 
 * This module implements an orchestrator-worker pattern for decomposing
 * high-level business requests into executable spreadsheet operations.
 */

export { TaskPlannerAgent, type TaskPlan } from './task-planner';
export { ExecutionAgent, type SpreadsheetTools, type StepResult } from './execution-agent';
export { AgentOrchestrator, type AgentResult } from './agent-orchestrator';
export { 
  EXAMPLE_CAC_DATA, 
  EXAMPLE_LTV_DATA, 
  EXAMPLE_REQUESTS,
  EXPECTED_TASK_PLANS,
  createMockSpreadsheetTools,
  runAgentDemo,
  testAgentIntegration 
} from './examples';

/**
 * Quick start guide for using the agent system:
 * 
 * 1. Create spreadsheet tools implementation:
 *    ```ts
 *    const tools: SpreadsheetTools = {
 *      getSpreadsheetContent: async (params) => { ... },
 *      insertValues: async (params) => { ... },
 *      insertFormula: async (params) => { ... }
 *    };
 *    ```
 * 
 * 2. Initialize the orchestrator:
 *    ```ts
 *    const orchestrator = new AgentOrchestrator(tools);
 *    ```
 * 
 * 3. Process business requests:
 *    ```ts
 *    const result = await orchestrator.processBusinessRequest(
 *      "Calculate CAC from my marketing data",
 *      spreadsheetData
 *    );
 *    ```
 * 
 * 4. Handle results:
 *    ```ts
 *    if (result.success) {
 *      console.log(result.summary);
 *      if (result.recommendations) {
 *        result.recommendations.forEach(rec => console.log(rec));
 *      }
 *    } else {
 *      console.error(result.error);
 *    }
 *    ```
 */

/**
 * Available business metrics that can be calculated:
 */
export const SUPPORTED_METRICS = [
  {
    name: 'CAC',
    fullName: 'Customer Acquisition Cost',
    description: 'Cost to acquire a new customer',
    formula: 'Marketing Spend / New Customers',
    requiredColumns: ['marketing_spend', 'new_customers'],
    examples: [
      'Calculate CAC from my marketing data',
      'What is our customer acquisition cost?',
      'Show me CAC by channel'
    ]
  },
  {
    name: 'LTV',
    fullName: 'Customer Lifetime Value', 
    description: 'Total value a customer brings over their lifetime',
    formula: 'Average Revenue Per Customer * Customer Lifespan',
    requiredColumns: ['revenue_per_customer', 'customer_lifespan'],
    examples: [
      'Calculate customer lifetime value',
      'Show me LTV by segment',
      'What is our LTV:CAC ratio?'
    ]
  },
  {
    name: 'Churn Rate',
    fullName: 'Customer Churn Rate',
    description: 'Percentage of customers who stop using the service',
    formula: 'Lost Customers / Total Customers',
    requiredColumns: ['lost_customers', 'total_customers'],
    examples: [
      'Calculate our churn rate',
      'What is monthly churn by segment?',
      'Show me revenue vs customer churn'
    ]
  },
  {
    name: 'ROAS',
    fullName: 'Return on Ad Spend',
    description: 'Revenue generated per dollar spent on advertising',
    formula: 'Ad Revenue / Ad Spend',
    requiredColumns: ['ad_revenue', 'ad_spend'],
    examples: [
      'Calculate return on ad spend',
      'Show me ROAS by campaign',
      'What is our blended ROAS?'
    ]
  },
  {
    name: 'MRR',
    fullName: 'Monthly Recurring Revenue',
    description: 'Predictable monthly revenue from subscriptions',
    formula: 'Sum of Monthly Subscription Revenue',
    requiredColumns: ['subscription_revenue'],
    examples: [
      'Calculate our MRR',
      'Show me MRR growth rate',
      'What is net new vs expansion MRR?'
    ]
  }
] as const;