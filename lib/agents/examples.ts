/**
 * Examples demonstrating agent-based workflow for business metrics
 */

import { AgentOrchestrator } from './agent-orchestrator';
import type { SpreadsheetTools } from './execution-agent';

/**
 * Example spreadsheet data for CAC calculation
 */
export const EXAMPLE_CAC_DATA = {
  id: 'example-workbook',
  name: 'Marketing Data Q4 2024',
  sheets: [{
    id: 'marketing-sheet',
    name: 'Marketing Campaigns',
    data: [
      ['Month', 'Marketing Spend', 'New Customers', 'Channel'],
      ['Jan', 15000, 150, 'Google Ads'],
      ['Feb', 18000, 180, 'Google Ads'],
      ['Mar', 12000, 120, 'Facebook'],
      ['Apr', 20000, 200, 'Google Ads'],
      ['May', 16000, 140, 'LinkedIn']
    ],
    rowCount: 6,
    colCount: 4,
    selection: {
      startRow: 0,
      startCol: 0,
      endRow: 5,
      endCol: 3,
      address: 'A1:D6',
      isRange: true
    }
  }],
  lastModified: new Date().toISOString(),
  hasData: true
};

/**
 * Example spreadsheet data for LTV calculation
 */
export const EXAMPLE_LTV_DATA = {
  id: 'ltv-workbook',
  name: 'Customer Revenue Analysis',
  sheets: [{
    id: 'customer-sheet',
    name: 'Customer Metrics',
    data: [
      ['Customer Segment', 'Monthly Revenue', 'Avg Lifespan (months)', 'Churn Rate'],
      ['Enterprise', 2500, 36, 0.05],
      ['SMB', 500, 24, 0.08],
      ['Startup', 200, 18, 0.12],
      ['Freelancer', 50, 12, 0.15]
    ],
    rowCount: 5,
    colCount: 4,
    selection: {
      startRow: 0,
      startCol: 0,
      endRow: 4,
      endCol: 3,
      address: 'A1:D5',
      isRange: true
    }
  }],
  lastModified: new Date().toISOString(),
  hasData: true
};

/**
 * Mock spreadsheet tools for testing
 */
export function createMockSpreadsheetTools(): SpreadsheetTools {
  let mockData = EXAMPLE_CAC_DATA;

  return {
    getSpreadsheetContent: async (params) => {
      const sheet = mockData.sheets[0];
      return {
        success: true,
        workbookName: mockData.name,
        hasData: mockData.hasData,
        sheetsCount: 1,
        sheets: [{
          name: sheet.name,
          rowCount: sheet.rowCount,
          colCount: sheet.colCount,
          hasData: true,
          data: sheet.data,
          dataPreview: sheet.data.slice(0, 5)
        }],
        activeSheet: {
          name: sheet.name,
          rowCount: sheet.rowCount,
          colCount: sheet.colCount,
          hasData: true,
          data: sheet.data
        }
      };
    },

    insertValues: async (params) => {
      console.log(`Mock insertValues: ${params.startCell} with ${params.values.length} rows`);
      return {
        success: true,
        action: 'INSERTED_VALUES',
        startCell: params.startCell,
        values: params.values,
        rowCount: params.values.length,
        colCount: params.values.length > 0 ? params.values[0].length : 0,
        message: `${params.values.length} rows inserted at ${params.startCell}`
      };
    },

    insertFormula: async (params) => {
      console.log(`Mock insertFormula: ${params.cellAddress} = ${params.formula}`);
      return {
        success: true,
        action: 'INSERTED_FORMULA',
        cellAddress: params.cellAddress,
        formula: params.formula,
        message: `Formula ${params.formula} inserted into ${params.cellAddress}`
      };
    }
  };
}

/**
 * Example usage patterns for different business metrics
 */
export const EXAMPLE_REQUESTS = {
  CAC: [
    'Calculate CAC from my marketing spend and customer data',
    'What is our customer acquisition cost?',
    'Show me CAC by marketing channel',
    'Calculate blended CAC for Q4'
  ],
  
  LTV: [
    'Calculate customer lifetime value for each segment',
    'What is the LTV for our enterprise customers?',
    'Show me LTV:CAC ratio',
    'Calculate predictive LTV based on revenue data'
  ],
  
  CHURN: [
    'Calculate our monthly churn rate',
    'What is the churn rate by customer segment?',
    'Show me revenue churn vs customer churn',
    'Calculate cohort-based churn analysis'
  ],
  
  ROAS: [
    'Calculate return on ad spend for each campaign',
    'What is our ROAS by marketing channel?',
    'Show me blended ROAS across all campaigns',
    'Calculate incremental ROAS'
  ],
  
  MRR: [
    'Calculate our monthly recurring revenue',
    'Show me MRR growth rate',
    'What is net new MRR vs expansion MRR?',
    'Calculate MRR by customer segment'
  ]
};

/**
 * Expected task plans for common requests
 */
export const EXPECTED_TASK_PLANS = {
  CAC_BASIC: {
    metric: 'Customer Acquisition Cost',
    steps: [
      {
        id: 'analyze-data',
        type: 'analyze' as const,
        description: 'Analyze spreadsheet to understand data structure',
        dependencies: []
      },
      {
        id: 'identify-spend-customers',
        type: 'identify_data' as const,
        description: 'Identify marketing spend and new customer columns',
        dependencies: ['analyze-data'],
        requiredColumns: ['marketing_spend', 'new_customers']
      },
      {
        id: 'calculate-cac',
        type: 'calculate' as const,
        description: 'Calculate CAC using formula: Marketing Spend / New Customers',
        dependencies: ['identify-spend-customers'],
        formula: '=B2/C2',
        outputLocation: 'E2'
      },
      {
        id: 'verify-calculation',
        type: 'verify' as const,
        description: 'Verify CAC calculation results',
        dependencies: ['calculate-cac']
      }
    ],
    dataRequirements: {
      requiredColumns: ['marketing_spend', 'new_customers'],
      assumptions: ['Marketing spend is total cost', 'New customers are acquired in same period'],
      missingData: []
    },
    confidence: 0.9
  }
};

/**
 * Demo function to test agent workflow
 */
export async function runAgentDemo() {
  console.log('🚀 Running Agent-Based Business Metric Calculation Demo\n');

  const tools = createMockSpreadsheetTools();
  const orchestrator = new AgentOrchestrator(tools);

  const testRequests = [
    'Calculate CAC from my marketing spend and customer data',
    'What is our customer lifetime value for each segment?'
  ];

  for (const request of testRequests) {
    console.log(`📊 Processing: "${request}"`);
    console.log('─'.repeat(50));

    try {
      const result = await orchestrator.processBusinessRequest(request, EXAMPLE_CAC_DATA);
      
      console.log(`✅ Success: ${result.success}`);
      console.log(`📈 Metric: ${result.metric}`);
      console.log(`📋 Summary: ${result.summary}`);
      console.log(`🎯 Confidence: ${result.plan.confidence}`);
      console.log(`📝 Steps Executed: ${result.executionResults.length}`);
      
      if (result.recommendations) {
        console.log(`💡 Recommendations:`);
        result.recommendations.forEach(rec => console.log(`   • ${rec}`));
      }
      
      if (result.error) {
        console.log(`❌ Error: ${result.error}`);
      }

    } catch (error) {
      console.log(`💥 Demo failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    console.log('\n' + '='.repeat(60) + '\n');
  }

  console.log('🏁 Demo completed');
}

/**
 * Integration test for the agent system
 */
export async function testAgentIntegration() {
  const tools = createMockSpreadsheetTools();
  const orchestrator = new AgentOrchestrator(tools);

  // Test CAC calculation
  const cacResult = await orchestrator.processBusinessRequest(
    'Calculate CAC from marketing spend and new customers',
    EXAMPLE_CAC_DATA
  );

  console.log('CAC Test Result:', {
    success: cacResult.success,
    metric: cacResult.metric,
    stepsExecuted: cacResult.executionResults.length,
    confidence: cacResult.plan.confidence
  });

  // Test LTV calculation
  const ltvResult = await orchestrator.processBusinessRequest(
    'Calculate customer lifetime value for each segment',
    EXAMPLE_LTV_DATA
  );

  console.log('LTV Test Result:', {
    success: ltvResult.success,
    metric: ltvResult.metric,
    stepsExecuted: ltvResult.executionResults.length,
    confidence: ltvResult.plan.confidence
  });

  return { cacResult, ltvResult };
}