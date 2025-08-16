import { initializeOTEL } from 'langsmith/experimental/otel/setup';

// Initialize OpenTelemetry for LangSmith tracing
export const { DEFAULT_LANGSMITH_SPAN_PROCESSOR } = initializeOTEL();

// Export a function to properly shutdown the span processor
export async function shutdownLangSmith() {
  try {
    await DEFAULT_LANGSMITH_SPAN_PROCESSOR.shutdown();
    console.log('[LangSmith] Successfully shut down span processor');
  } catch (error) {
    console.error('[LangSmith] Error shutting down span processor:', error);
  }
}

// Export a function to force flush remaining traces
export async function flushLangSmith() {
  try {
    await DEFAULT_LANGSMITH_SPAN_PROCESSOR.forceFlush();
    console.log('[LangSmith] Successfully flushed remaining traces');
  } catch (error) {
    console.error('[LangSmith] Error flushing traces:', error);
  }
}