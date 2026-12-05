import { API_BASE_URL } from '@/config/env.config';
import axios from 'axios';
import type { PatternAnalysisResponse } from './apiAI.types';
import { throwIfPlanLimit } from '@/api/Billing/planLimit';
import { billingService } from '@/services/billingService';

export type {
  PatternChip,
  PatternAnalysisData,
  PatternAnalysisResponse,
  TimelineBlock,
} from './apiAI.types';
import { httpErrorFrom } from '@/utils/errors/codedError';

const getAnalyzePatternsEndpoint = () => {
  const isDev = import.meta.env.DEV;
  const baseUrl = isDev ? '' : API_BASE_URL;
  return `${baseUrl}/ai/analyze-patterns`;
};

export const fetchAIBehavioralPatterns =
  async (): Promise<PatternAnalysisResponse> => {
    const endpoint = getAnalyzePatternsEndpoint();
    const makeRequest = () =>
      fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      });

    let response = await makeRequest();

    if (response.status === 401) {
      try {
        const { store } = await import('@/redux/store');
        const user = store.getState().auth.user;
        if (user) {
          await axios.post(
            `${API_BASE_URL}/auth/refresh`,
            { userId: user.id },
            { withCredentials: true },
          );
          response = await makeRequest();
        }
      } catch (refreshErr) {
        console.error(
          'Failed to refresh token during pattern analysis fetch:',
          refreshErr,
        );
      }
    }

    await throwIfPlanLimit(response);
    if (!response.ok) {
      throw await httpErrorFrom(response);
    }
    billingService.noteAIAllowance((name) => response.headers.get(name));

    return response.json();
  };
