/**
 * Examples of reasoning-based agent responses for spreadsheet analysis
 * These demonstrate the step-by-step analytical thinking approach
 */

export const REASONING_EXAMPLES = {
  /**
   * Example 1: Calculate LTV from marketing data
   * Shows how the LLM should reason through business metrics
   */
  calculateLTV: {
    userRequest: "Calculate LTV (Customer Lifetime Value) from my marketing data",
    
    expectedResponse: `I need to calculate LTV (Customer Lifetime Value). LTV represents the total revenue a customer will generate over their relationship with the business. The basic formula is: Average Revenue Per Customer × Average Customer Lifespan.

To calculate LTV, I need revenue data and customer lifespan data. Let me inspect the spreadsheet to see what columns are available.

*[calls getSpreadsheetContent tool]*

I see columns for "Monthly Revenue", "Customer Count", and "Avg Months Retained". I can derive the LTV calculation using these columns:
- Average Revenue Per Customer = Monthly Revenue ÷ Customer Count  
- Customer Lifespan = Avg Months Retained
- LTV = (Monthly Revenue ÷ Customer Count) × Avg Months Retained

Based on the available data, I can calculate LTV using the formula =(B2/C2)*D2 where B2 is Monthly Revenue, C2 is Customer Count, and D2 is Avg Months Retained.

*[calls insertValues to add LTV header]*
*[calls insertFormula to add LTV calculation]*

Added LTV calculation in column E. The calculated LTV values show the lifetime value for each customer segment, which helps determine how much you can spend on customer acquisition.`,

    reasoningSteps: [
      "UNDERSTAND: Define what LTV means and its business importance",
      "ANALYZE: Inspect spreadsheet data to see available columns", 
      "IDENTIFY: Map available data to calculation requirements",
      "REASON: Work through the calculation logic step-by-step",
      "EXECUTE: Use basic tools to implement the solution",
      "VALIDATE: Explain business meaning of results"
    ]
  },

  /**
   * Example 2: Calculate CAC from marketing spend data
   */
  calculateCAC: {
    userRequest: "Calculate CAC from my marketing data",
    
    expectedResponse: `I need to calculate CAC (Customer Acquisition Cost). CAC represents how much it costs to acquire a new customer and is calculated as: Total Marketing Spend ÷ Number of New Customers.

Let me examine the spreadsheet to see what marketing data is available.

*[calls getSpreadsheetContent tool]*

I see columns for "Marketing Spend" and "New Customers". I can calculate CAC directly using these columns with the formula =A2/B2 where A2 is Marketing Spend and B2 is New Customers.

*[calls insertValues to add CAC header]*  
*[calls insertFormula to add CAC calculation]*

Added CAC calculation in column C. The calculated CAC shows it costs approximately $X to acquire each new customer. For reference, a healthy LTV:CAC ratio is typically 3:1 or higher.`,

    reasoningSteps: [
      "UNDERSTAND: Define CAC and its calculation",
      "ANALYZE: Check available marketing data columns",
      "IDENTIFY: Map marketing spend and customer data to CAC formula", 
      "EXECUTE: Implement calculation using insertFormula",
      "VALIDATE: Provide business context for the results"
    ]
  },

  /**
   * Example 3: Direct formula request (no reasoning needed)
   */
  directFormula: {
    userRequest: "Add column D with formula =B2/A2",
    
    expectedResponse: `*[calls insertFormula with cellAddress: "D2", formula: "=B2/A2"]*

Added formula =B2/A2 in cell D2.`,

    reasoningSteps: [
      "EXECUTE: Direct tool usage for explicit formula request"
    ]
  }
} as const;

/**
 * Business metrics knowledge base for reasoning
 * The LLM can reference these during analysis
 */
export const BUSINESS_METRICS_KNOWLEDGE = {
  CAC: {
    name: "Customer Acquisition Cost",
    formula: "Total Marketing Spend ÷ Number of New Customers",
    businessMeaning: "Cost to acquire each new customer",
    healthyBenchmarks: "Should be less than 1/3 of LTV",
    commonVariations: ["CAC by channel", "Blended CAC", "Paid vs Organic CAC"]
  },
  
  LTV: {
    name: "Customer Lifetime Value", 
    formula: "Average Revenue Per Customer × Average Customer Lifespan",
    businessMeaning: "Total revenue expected from a customer relationship",
    healthyBenchmarks: "Should be at least 3x CAC",
    commonVariations: ["Historical LTV", "Predictive LTV", "Cohort LTV"]
  },
  
  CHURN_RATE: {
    name: "Churn Rate",
    formula: "Lost Customers ÷ Total Customers at Start of Period", 
    businessMeaning: "Percentage of customers who stop using the service",
    healthyBenchmarks: "Monthly churn <5% for SaaS, varies by industry",
    commonVariations: ["Customer churn", "Revenue churn", "Gross vs Net churn"]
  },
  
  ROAS: {
    name: "Return on Ad Spend",
    formula: "Revenue from Ads ÷ Ad Spend",
    businessMeaning: "Revenue generated per dollar spent on advertising", 
    healthyBenchmarks: "4:1 or higher for most businesses",
    commonVariations: ["ROAS by channel", "Blended ROAS", "ROAS by campaign"]
  }
} as const;

/**
 * Reasoning patterns the LLM should follow
 */
export const REASONING_PATTERNS = {
  businessMetricRequest: [
    "1. UNDERSTAND: What does this metric mean and why is it important?",
    "2. ANALYZE: What data do I need and what's available in the spreadsheet?", 
    "3. IDENTIFY: How can I map available data to the required calculation?",
    "4. REASON: What's the specific formula with exact cell references?",
    "5. EXECUTE: Use tools to implement the solution",
    "6. VALIDATE: Do the results make business sense?"
  ],
  
  dataAnalysis: [
    "1. INSPECT: Look at the current spreadsheet structure and data",
    "2. UNDERSTAND: What question is being asked?",
    "3. IDENTIFY: What calculations or transformations are needed?", 
    "4. PLAN: How to implement using available tools",
    "5. EXECUTE: Perform the analysis",
    "6. INTERPRET: Explain what the results mean"
  ],
  
  directAction: [
    "1. EXECUTE: Perform the requested action directly",
    "2. CONFIRM: State what was accomplished"
  ]
} as const;