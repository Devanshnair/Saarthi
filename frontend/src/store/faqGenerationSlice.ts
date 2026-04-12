import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import axios from 'axios';

const API_BASE = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000';

// --- Types ---

export type ComponentType =
  | 'choice_buttons'
  | 'document_selector'
  | 'input_prompt'
  | 'category_selector'
  | 'faq_list'
  | 'confirmation';

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
  category?: string;
}

export interface UIComponentBlock {
  type: ComponentType;
  payload: Record<string, unknown>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content?: string;
  component?: UIComponentBlock;
  /** When the server returns multiple UI blocks in one turn */
  components?: UIComponentBlock[];
  timestamp: string;
}

export interface FAQGenerationState {
  currentStep: number;
  history: ChatMessage[];
  selectedSource: 'existing_docs' | 'new_upload' | null;
  selectedDocIds: string[];
  /** Topic text for topic-only path (persisted for category + generation steps). */
  topicContext: string | null;
  /** Slug from server category_selector: all | orders | account | ... */
  faqCategory: string | null;
  generatedFAQs: FAQItem[];
  isLoading: boolean;
  error: string | null;
}

const initialState: FAQGenerationState = {
  currentStep: 1,
  history: [],
  selectedSource: null,
  selectedDocIds: [],
  topicContext: null,
  faqCategory: null,
  generatedFAQs: [],
  isLoading: false,
  error: null,
};

// --- Async Thunks ---

export const fetchNextStep = createAsyncThunk(
  'faqGenerator/fetchNextStep',
  async (payload: { prompt?: string } | undefined, { getState, rejectWithValue }) => {
    try {
      const state = (getState() as { faqGenerator: FAQGenerationState }).faqGenerator;
      const response = await axios.post(
        `${API_BASE}/api/dashboard/faq-generator/next`,
        {
          current_step: state.currentStep,
          selected_source: state.selectedSource,
          selected_document_ids: state.selectedDocIds.map((id) => String(id)),
          generated_faqs: state.generatedFAQs,
          input_prompt: payload?.prompt ?? null,
          topic_context: state.topicContext,
          faq_category: state.faqCategory,
        },
        {
          headers: { Authorization: `Bearer ${localStorage.getItem('supportos_token')}` },
        }
      );
      return response.data;
    } catch (error: unknown) {
      const err = error as { response?: { data?: { detail?: string } } };
      return rejectWithValue(err.response?.data?.detail || 'Failed to fetch next step');
    }
  }
);

export const saveFAQs = createAsyncThunk(
  'faqGenerator/saveFAQs',
  async (
    payload: { faqs: FAQItem[]; defaultCategory?: string },
    { rejectWithValue }
  ) => {
    try {
      const { faqs, defaultCategory } = payload;
      const response = await axios.post(
        `${API_BASE}/api/dashboard/faq-generator/save`,
        {
          faqs,
          default_category: defaultCategory ?? null,
        },
        {
          headers: { Authorization: `Bearer ${localStorage.getItem('supportos_token')}` },
        }
      );
      return response.data;
    } catch (error: unknown) {
      const err = error as { response?: { data?: { detail?: string } } };
      return rejectWithValue(err.response?.data?.detail || 'Failed to save FAQs');
    }
  }
);

// --- Slice ---

const faqGenerationSlice = createSlice({
  name: 'faqGenerator',
  initialState,
  reducers: {
    setSource: (state, action: PayloadAction<'existing_docs' | 'new_upload'>) => {
      state.selectedSource = action.payload;
      state.currentStep = 2;
      state.topicContext = null;
      state.faqCategory = null;
    },
    setDocIds: (state, action: PayloadAction<string[]>) => {
      state.selectedDocIds = action.payload.map((id) => String(id));
      state.topicContext = null;
      state.currentStep = 3;
    },
    setFaqCategory: (state, action: PayloadAction<string>) => {
      state.faqCategory = action.payload;
    },
    updateFAQ: (state, action: PayloadAction<{ id: string; question?: string; answer?: string }>) => {
      const index = state.generatedFAQs.findIndex((f) => f.id === action.payload.id);
      if (index !== -1) {
        state.generatedFAQs[index] = { ...state.generatedFAQs[index], ...action.payload };
      }
    },
    resetGenerator: (state) => {
      state.currentStep = 1;
      state.selectedSource = null;
      state.selectedDocIds = [];
      state.topicContext = null;
      state.faqCategory = null;
      state.generatedFAQs = [];

      state.history.push({
        id: 'start-another-' + Date.now().toString(),
        role: 'assistant',
        content: "Awesome! Let's generate more FAQs. How would you like to start this time?",
        component: {
          type: 'choice_buttons',
          payload: {
            title: 'How would you like to generate FAQs?',
            options: [
              { label: 'From Existing Documents', value: 'existing_docs' },
              { label: 'From a specific Topic', value: 'new_upload' },
            ],
          },
        },
        timestamp: new Date().toISOString(),
      });
    },
    popStep: (state) => {
      if (state.history.length > 1) {
        state.history.pop();
        if (state.history.length > 0 && state.history[state.history.length - 1].role === 'user') {
          state.history.pop();
        }
        state.currentStep = Math.max(1, state.currentStep - 1);
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNextStep.pending, (state, action) => {
        state.isLoading = true;
        state.error = null;
        const p = action.meta.arg?.prompt;
        if (p) {
          state.history.push({
            id: Date.now().toString(),
            role: 'user',
            content: p,
            timestamp: new Date().toISOString(),
          });
        }
        if (
          p &&
          state.selectedSource === 'new_upload' &&
          state.selectedDocIds.length === 0 &&
          state.currentStep === 3
        ) {
          const tr = p.trim();
          if (!/^(please extract|i've selected|category:)/i.test(tr)) {
            state.topicContext = p;
          }
        }
      })
      .addCase(fetchNextStep.fulfilled, (state, action) => {
        state.isLoading = false;

        const nextStep = action.payload.next_step as number;

        if (nextStep === 1 && state.currentStep !== 1) {
          state.selectedSource = null;
          state.selectedDocIds = [];
          state.generatedFAQs = [];
          state.topicContext = null;
          state.faqCategory = null;
        }

        if (nextStep === 6) {
          state.selectedSource = null;
          state.selectedDocIds = [];
          state.generatedFAQs = [];
          state.topicContext = null;
          state.faqCategory = null;
        }

        state.currentStep = nextStep;

        const rawComponents = (action.payload.components || []) as UIComponentBlock[];
        const assistantMessage: ChatMessage = {
          id: 'res-' + Date.now().toString(),
          role: 'assistant',
          content: action.payload.content || "Here's the next step:",
          component: rawComponents[0],
          components: rawComponents.length > 1 ? rawComponents : undefined,
          timestamp: new Date().toISOString(),
        };
        state.history.push(assistantMessage);

        const faqListComponent = rawComponents.find((c) => c.type === 'faq_list') as
          | { type: 'faq_list'; payload: { faqs: FAQItem[] } }
          | undefined;
        if (faqListComponent?.payload?.faqs) {
          state.generatedFAQs = faqListComponent.payload.faqs;
        }
      })
      .addCase(fetchNextStep.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
});

export const { setSource, setDocIds, setFaqCategory, updateFAQ, resetGenerator, popStep } =
  faqGenerationSlice.actions;
export default faqGenerationSlice.reducer;
