import { EvacuationOptimizer, OptimizeParams } from '../analytics/EvacuationOptimizer';

self.onmessage = (e: MessageEvent<OptimizeParams>) => {
  const params = e.data;

  try {
    const report = EvacuationOptimizer.optimize({
      ...params,
      onProgress: (progress) => {
        self.postMessage({ type: 'PROGRESS', progress });
      },
    });

    self.postMessage({ type: 'COMPLETE', report });
  } catch (error) {
    self.postMessage({
      type: 'ERROR',
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
