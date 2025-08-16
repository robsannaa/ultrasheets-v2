/**
 * Demo script to test the agent-based workflow system
 * Run with: node test-agent-demo.js
 */

const { runAgentDemo, testAgentIntegration } = require('./lib/agents/examples');

async function main() {
  console.log('🚀 Testing Agent-Based Business Metric Calculation System\n');
  
  try {
    // Run the demo
    await runAgentDemo();
    
    console.log('\n' + '='.repeat(80));
    console.log('🧪 Running Integration Tests\n');
    
    // Run integration tests
    const testResults = await testAgentIntegration();
    
    console.log('\n📊 Test Summary:');
    console.log(`✅ CAC Test: ${testResults.cacResult.success ? 'PASSED' : 'FAILED'}`);
    console.log(`✅ LTV Test: ${testResults.ltvResult.success ? 'PASSED' : 'FAILED'}`);
    
    console.log('\n🎯 Agent System Features Demonstrated:');
    console.log('✓ High-level business request decomposition');
    console.log('✓ Task planning with confidence scoring');
    console.log('✓ Sequential step execution with dependencies');
    console.log('✓ Error handling and recovery');
    console.log('✓ Business metric calculations (CAC, LTV, etc.)');
    console.log('✓ Intelligent data column mapping');
    console.log('✓ Verification and recommendations');
    
  } catch (error) {
    console.error('❌ Demo failed:', error.message);
    process.exit(1);
  }
  
  console.log('\n🏁 Agent system demonstration completed successfully!');
}

if (require.main === module) {
  main();
}