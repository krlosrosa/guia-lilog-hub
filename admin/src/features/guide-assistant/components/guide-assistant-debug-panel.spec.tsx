/**
 * @vitest-environment jsdom
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { GuideAssistantDebugPanel } from '~/features/guide-assistant/components/guide-assistant-debug-panel';

describe('GuideAssistantDebugPanel', () => {
  it('shows intent and usedLlm flag', () => {
    render(
      <GuideAssistantDebugPanel
        debug={{
          intent: 'RANK_COMPARE',
          effectiveQuery: 'salão',
          usedLlm: false,
          minSimilarity: 0.35,
          weights: {
            similarity: 0.5,
            rating: 0.2,
            proximity: 0.2,
            openNow: 0.1,
          },
          candidateLimit: 50,
          billingVitrineGateEnabled: false,
          candidatesEvaluated: 2,
          items: [],
        }}
      />,
    );

    expect(screen.getByText('RANK_COMPARE')).toBeInTheDocument();
    expect(screen.getByText('Não')).toBeInTheDocument();
  });
});
