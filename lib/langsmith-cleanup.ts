import { shutdownLangSmith, flushLangSmith } from './langsmith';

// Handle cleanup on application shutdown
if (typeof window !== 'undefined') {
  // Client-side cleanup
  window.addEventListener('beforeunload', async () => {
    try {
      await flushLangSmith();
    } catch (error) {
      console.warn('[LangSmith] Could not flush traces on page unload:', error);
    }
  });
} else {
  // Server-side cleanup
  process.on('SIGINT', async () => {
    console.log('[LangSmith] Shutting down...');
    try {
      await shutdownLangSmith();
    } catch (error) {
      console.error('[LangSmith] Error during shutdown:', error);
    }
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.log('[LangSmith] Terminating...');
    try {
      await shutdownLangSmith();
    } catch (error) {
      console.error('[LangSmith] Error during termination:', error);
    }
    process.exit(0);
  });
}
