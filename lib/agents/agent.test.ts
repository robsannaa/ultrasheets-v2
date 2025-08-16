/**
 * Test suite for agent-based workflow system
 */

import { describe, it, expect, beforeEach } from '@jest/globals';
import { AgentOrchestrator } from './agent-orchestrator';
import { TaskPlannerAgent } from './task-planner';
import { ExecutionAgent } from './execution-agent';
import { createMockSpreadsheetTools, EXAMPLE_CAC_DATA, EXAMPLE_LTV_DATA } from './examples';

describe('Agent-Based Workflow System', () => {
  let orchestrator: AgentOrchestrator;
  let mockTools: any;

  beforeEach(() => {
    mockTools = createMockSpreadsheetTools();
    orchestrator = new AgentOrchestrator(mockTools);
  });

  describe('TaskPlannerAgent', () => {
    let planner: TaskPlannerAgent;

    beforeEach(() => {
      planner = new TaskPlannerAgent();
    });

    it('should create a task plan for CAC calculation', async () => {
      const plan = await planner.createTaskPlan(
        'Calculate CAC from my marketing spend and customer data',
        EXAMPLE_CAC_DATA
      );

      expect(plan.metric).toContain('Customer Acquisition Cost');
      expect(plan.steps).toHaveLength(4); // analyze, identify_data, calculate, verify
      expect(plan.dataRequirements.requiredColumns).toContain('marketing_spend');
      expect(plan.dataRequirements.requiredColumns).toContain('new_customers');
      expect(plan.confidence).toBeGreaterThan(0.5);
    }, 30000);

    it('should create a task plan for LTV calculation', async () => {
      const plan = await planner.createTaskPlan(
        'Calculate customer lifetime value for each segment',
        EXAMPLE_LTV_DATA
      );

      expect(plan.metric).toContain('Lifetime Value');
      expect(plan.steps.length).toBeGreaterThan(0);
      expect(plan.confidence).toBeGreaterThan(0.5);
    }, 30000);

    it('should handle unclear requests with low confidence', async () => {
      const plan = await planner.createTaskPlan(
        'Do something with the data',
        { sheets: [] }
      );

      expect(plan.confidence).toBeLessThan(0.5);
    }, 30000);
  });

  describe('ExecutionAgent', () => {
    let executor: ExecutionAgent;

    beforeEach(() => {
      executor = new ExecutionAgent(mockTools);
    });

    it('should execute a simple task plan', async () => {
      const simplePlan = {
        metric: 'Test Metric',
        steps: [
          {
            id: 'analyze',
            type: 'analyze' as const,
            description: 'Analyze data',
            dependencies: []
          },
          {
            id: 'calculate',
            type: 'calculate' as const,
            description: 'Calculate result',
            dependencies: ['analyze'],
            formula: '=A1+A2',
            outputLocation: 'B1'
          }
        ],
        dataRequirements: {
          requiredColumns: [],
          assumptions: [],
          missingData: []
        },
        confidence: 0.9
      };

      const result = await executor.executeTaskPlan(simplePlan);

      expect(result.success).toBe(true);
      expect(result.results).toHaveLength(2);
      expect(result.results[0].stepId).toBe('analyze');
      expect(result.results[1].stepId).toBe('calculate');
    });

    it('should handle dependency failures', async () => {
      const planWithDependencies = {
        metric: 'Test Metric',
        steps: [
          {
            id: 'step1',
            type: 'analyze' as const,
            description: 'First step',
            dependencies: []
          },
          {
            id: 'step2',
            type: 'calculate' as const,
            description: 'Depends on step1',
            dependencies: ['step1'],
            formula: '=SUM(A:A)',
            outputLocation: 'B1'
          }
        ],
        dataRequirements: {
          requiredColumns: [],
          assumptions: [],
          missingData: []
        },
        confidence: 0.9
      };

      const result = await executor.executeTaskPlan(planWithDependencies);
      expect(result.results).toHaveLength(2);
    });
  });

  describe('AgentOrchestrator', () => {
    it('should process CAC calculation request', async () => {
      const result = await orchestrator.processBusinessRequest(
        'Calculate CAC from my marketing spend and customer data',
        EXAMPLE_CAC_DATA
      );

      expect(result.success).toBe(true);
      expect(result.metric).toContain('Customer Acquisition Cost');
      expect(result.summary).toContain('calculation');
      expect(result.executionResults.length).toBeGreaterThan(0);
    }, 60000);

    it('should process LTV calculation request', async () => {
      const result = await orchestrator.processBusinessRequest(
        'Calculate customer lifetime value for each segment',
        EXAMPLE_LTV_DATA
      );

      expect(result.success).toBe(true);
      expect(result.metric).toContain('Lifetime Value');
      expect(result.summary).toContain('calculation');
    }, 60000);

    it('should handle requests with missing data', async () => {
      const emptyData = {
        id: 'empty',
        name: 'Empty Sheet',
        sheets: [{
          id: 'sheet1',
          name: 'Empty',
          data: [],
          rowCount: 0,
          colCount: 0
        }],
        lastModified: new Date().toISOString(),
        hasData: false
      };

      const result = await orchestrator.processBusinessRequest(
        'Calculate CAC from my data',
        emptyData
      );

      expect(result.success).toBe(false);
      expect(result.plan.confidence).toBeLessThan(0.5);
    }, 60000);

    it('should provide recommendations', async () => {
      const result = await orchestrator.processBusinessRequest(
        'Calculate CAC from my marketing data',
        EXAMPLE_CAC_DATA
      );

      if (result.success && result.recommendations) {
        expect(result.recommendations.length).toBeGreaterThan(0);
        expect(result.recommendations.some(rec => 
          rec.includes('CAC') || rec.includes('payback') || rec.includes('LTV')
        )).toBe(true);
      }
    }, 60000);
  });

  describe('Integration Tests', () => {
    it('should handle multiple metric calculations', async () => {
      const requests = [
        'Calculate CAC from marketing data',
        'Show me customer lifetime value',
        'What is our churn rate?'
      ];

      const results = await Promise.all(
        requests.map(request => 
          orchestrator.processBusinessRequest(request, EXAMPLE_CAC_DATA)
        )
      );

      results.forEach((result, index) => {
        expect(result).toBeDefined();
        expect(result.metric).toBeDefined();
        console.log(`Request ${index + 1}: ${result.metric} - Success: ${result.success}`);
      });
    }, 120000);

    it('should maintain session state across calculations', async () => {
      // First calculation
      const cacResult = await orchestrator.processBusinessRequest(
        'Calculate CAC from my marketing data',
        EXAMPLE_CAC_DATA
      );

      expect(cacResult.success).toBe(true);

      // Second calculation should work with updated state
      const followUpResult = await orchestrator.processBusinessRequest(
        'Now calculate the CAC payback period',
        EXAMPLE_CAC_DATA
      );

      expect(followUpResult).toBeDefined();
      expect(followUpResult.metric).toBeDefined();
    }, 90000);
  });

  describe('Error Handling', () => {
    it('should handle malformed spreadsheet data', async () => {
      const malformedData = {
        // Missing required fields
        sheets: null
      };

      const result = await orchestrator.processBusinessRequest(
        'Calculate CAC',
        malformedData
      );

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    }, 30000);

    it('should handle tool execution failures', async () => {
      const failingTools = {
        ...mockTools,
        insertFormula: async () => {
          throw new Error('Formula insertion failed');
        }
      };

      const failingOrchestrator = new AgentOrchestrator(failingTools);
      
      const result = await failingOrchestrator.processBusinessRequest(
        'Calculate CAC',
        EXAMPLE_CAC_DATA
      );

      // Should handle gracefully and provide meaningful error
      expect(result).toBeDefined();
      expect(result.success).toBe(false);
    }, 30000);
  });
});

/**
 * Performance benchmarks
 */
describe('Performance Tests', () => {
  let orchestrator: AgentOrchestrator;

  beforeEach(() => {
    const mockTools = createMockSpreadsheetTools();
    orchestrator = new AgentOrchestrator(mockTools);
  });

  it('should complete CAC calculation within 10 seconds', async () => {
    const startTime = Date.now();
    
    const result = await orchestrator.processBusinessRequest(
      'Calculate CAC from my marketing data',
      EXAMPLE_CAC_DATA
    );
    
    const duration = Date.now() - startTime;
    
    expect(duration).toBeLessThan(10000); // 10 seconds
    expect(result.success).toBe(true);
  }, 15000);

  it('should handle concurrent requests', async () => {
    const requests = Array(3).fill('Calculate CAC from marketing data');
    
    const startTime = Date.now();
    
    const results = await Promise.all(
      requests.map(request => 
        orchestrator.processBusinessRequest(request, EXAMPLE_CAC_DATA)
      )
    );
    
    const duration = Date.now() - startTime;
    
    expect(duration).toBeLessThan(20000); // 20 seconds for 3 concurrent requests
    expect(results.every(r => r.success)).toBe(true);
  }, 30000);
});