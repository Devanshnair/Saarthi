import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import axios from 'axios';

// --- Types ---

export type ComponentType = 'choice_buttons' | 'document_selector' | 'input_prompt' | 'faq_list' | 'confirmation';

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content?: string;
  component?: {
    type: ComponentType;
    payload: any;
  };
  timestamp: string;
}

export interface FAQGenerationState {
  currentStep: number;
  history: ChatMessage[];
  selectedSource: 'existing_docs' | 'new_upload' | null;
  selectedDocIds: string[]; // Changed from selectedDocId: string | null
  generatedFAQs: FAQItem[];
  isLoading: boolean;
  error: string | null;
}

const initialState: FAQGenerationState = {
  currentStep: 1,
  history: [
    {
      id: 'init',
      role: 'assistant',
      content: "Hello! I'm your AI FAQ Architect. I can help you transform your documents and knowledge base into clear, helpful FAQ pairs. How would you like to start?",
      component: {
        type: 'choice_buttons',
        payload: {
          options: [
            { label: "Use existing knowledge base docs", value: "existing_docs" },
            { label: "New upload / Manual text context", value: "new_upload" }
          ]
        }
      },
      timestamp: new Date().toISOString()
    }
  ],
  selectedSource: null,
  selectedDocIds: [],
  generatedFAQs: [],
  isLoading: false,
  error: null,
};

// --- Async Thunks ---

export const fetchNextStep = createAsyncThunk(
  'faqGenerator/fetchNextStep',
  async (payload: { prompt?: string } | undefined, { getState, rejectWithValue }) => {
    try {
      const state = (getState() as any).faqGenerator as FAQGenerationState;
      // Mock result if backend is unavailable for development/demo
      if (import.meta.env.DEV && !import.meta.env.VITE_BACKEND_LIVE) {
        return getMockStep(state.currentStep, state.selectedSource, payload?.prompt, state.selectedDocIds);
      }
      
      const response = await axios.post('http://localhost:8000/api/dashboard/faq-generator/next', {
        current_step: state.currentStep,
        selected_source: state.selectedSource,
        selected_document_ids: state.selectedDocIds,
        generated_faqs: state.generatedFAQs,
        input_prompt: payload?.prompt }, { headers: { Authorization: `Bearer ${localStorage.getItem("supportos_token")}` } });
      return response.data;
    } catch (error: any) {
      // Fallback to mock in dev if request fails (backend not running)
      if (import.meta.env.DEV) {
        const state = (getState() as any).faqGenerator as FAQGenerationState;
        return getMockStep(state.currentStep, state.selectedSource, payload?.prompt, state.selectedDocIds);
      }
      return rejectWithValue(error.response?.data?.detail || 'Failed to fetch next step');
    }
  }
);

// --- Mock Intent Classifier / Flow logic ---
function getMockStep(step: number, source: any, prompt?: string, selectedDocIds: string[] = []) {
  const input = prompt?.toLowerCase() || "";
  
  // 1. Initial State / Restart
  if (!source && !input) {
    return {
      next_step: 1,
      content: "Hello! I'm your AI FAQ Architect. I can help you transform your documents and knowledge base into clear, helpful FAQ pairs. How would you like to start?",
      components: [{
        type: 'choice_buttons',
        payload: {
          options: [
            { label: "Use existing knowledge base docs", value: "existing_docs" },
            { label: "New upload / Manual text context", value: "new_upload" }
          ]
        }
      }]
    };
  }

  // 2. Classify Intents from Prompt
  const intents = {
    use_existing: input.includes('existing') || input.includes('knowledge base') || input.includes('doc'),
    use_new: input.includes('new') || input.includes('upload') || input.includes('manual'),
    generate: input.includes('generate') || input.includes('faq') || input.includes('extract') || input.includes('uploaded'),
    reset: input.includes('reset') || input.includes('restart') || input.includes('clear'),
  };

  // If step is 3, logic must either go to 4 (approve) or stay at 3 (if no specific instruction)
  if (step === 3) {
    if (input.includes('discard') || input.includes('try something else')) {
      return {
        next_step: 1,
        content: "Alright, I've discarded those drafts. Let's start fresh. What would you like to use for context this time?",
        components: [{
          type: 'choice_buttons',
          payload: {
            options: [
              { label: "Use existing knowledge base docs", value: "existing_docs" },
              { label: "New upload / Manual text context", value: "new_upload" }
            ]
          }
        }]
      };
    }
    if (input.includes('approve') || input.includes('save')) {
      return {
        next_step: 4,
        content: "Success! I've synchronized the selected FAQ pairs with your organization's live knowledge base. They are now active and will be used by the chatbot for customer inquiries.",
        components: [{
          type: 'confirmation',
          payload: {
            message: "3 FAQ pairs successfully added to your library.",
            stats: {
              added: 3,
              skipped: 0
            }
          }
        }]
      };
    }
    // Stay on step 3 if just chatting or if they didn't approve yet
    return {
      next_step: 3,
      content: "I'm still holding these FAQ drafts for your review. Would you like me to save them to your library, or should I generate more based on different documents?",
      components: [{
        type: 'faq_list',
        payload: {
          title: "Extracted FAQ Drafts",
          faqs: [
            { id: 'f1', question: "What is your refund window?", answer: "Customers can request a full refund within 30 days of purchase, provided the item is in original condition.", category: "Policy" },
            { id: 'f2', question: "Do you ship internationally?", answer: "Yes, we ship to over 50 countries. International shipping times vary between 7-14 business days.", category: "Shipping" },
            { id: 'f3', question: "How do I track my order?", answer: "Once shipped, you will receive an email with a tracking link. You can also track via the 'My Orders' section in your account.", category: "Orders" }
          ]
        }
      }]
    };
  }

  // If they are at Step 2 and picked a document OR provided a descriptive prompt
  if (step === 2 && (selectedDocIds?.length > 0 || intents.generate)) {
    return {
      next_step: 3,
      content: selectedDocIds?.length > 0 
        ? `I've analyzed the ${selectedDocIds.length} selected document(s) and extracted the most relevant Q&A pairs for your review.`
        : "I've analyzed the given information and extracted the most relevant Q&A pairs for your review.",
      components: [{
        type: 'faq_list',
        payload: {
          title: "Extracted FAQ Drafts",
          faqs: [
            { id: 'f1', question: "What is your refund window?", answer: "Customers can request a full refund within 30 days of purchase, provided the item is in original condition.", category: "Policy" },
            { id: 'f2', question: "Do you ship internationally?", answer: "Yes, we ship to over 50 countries. International shipping times vary between 7-14 business days.", category: "Shipping" },
            { id: 'f3', question: "How do I track my order?", answer: "Once shipped, you will receive an email with a tracking link. You can also track via the 'My Orders' section in your account.", category: "Orders" }
          ]
        }
      }]
    };
  }

  // If user says "use existing" at any point, show doc selector
  if (intents.use_existing || (step === 2 && source === 'existing_docs')) {
    return {
      next_step: 2,
      content: "Excellent. I've accessed your organization's knowledge base. Which documents should I use as the primary source for extraction? You can select multiple documents or search for specific ones.",
      components: [{
        type: 'document_selector',
        payload: {
          title: "Knowledge Base Documents",
          documents: [
            { id: "1", name: "refund-policy.pdf", type: "pdf", size: "1.2MB" },
            { id: "2", name: "shipping-guide.docx", type: "docx", size: "0.8MB" },
            { id: "3", name: "security-audit-2024.pdf", type: "pdf", size: "3.5MB" },
            { id: "4", name: "billing-faq.pdf", type: "pdf", size: "0.4MB" },
            { id: "5", name: "terms-of-service.docx", type: "docx", size: "2.1MB" },
            { id: "6", name: "marketing-strategy-2024.pdf", type: "pdf", size: "1.2MB" },
            { id: "7", name: "api-documentation.pdf", type: "pdf", size: "5.8MB" },
            { id: "8", name: "employee-handbook.pdf", type: "pdf", size: "4.2MB" },
            { id: "9", name: "customer-success-stories.docx", type: "docx", size: "1.5MB" },
            { id: "10", name: "product-roadmap.pdf", type: "pdf", size: "2.3MB" }
          ]
        }
      }]
    };
  }

  // If user says "new upload" at any point, show upload UI
  if (intents.use_new || (step === 2 && source === 'new_upload')) {
    return {
      next_step: 2,
      content: "Great. Please upload the specific documents you want to use, or paste raw text below. I'll analyze the content directly.",
      components: [{
        type: 'input_prompt',
        payload: {
          title: "Provide Manual Context",
          placeholder: "Paste manual text or type a prompt..."
        }
      }]
    };
  }

  // Fallback / General Text Response
  return {
    next_step: step,
    content: "I'm sorry, I didn't quite catch that strategy. Would you like to use existing documents or start with a fresh upload?",
    components: [{
      type: 'choice_buttons',
      payload: {
        options: [
          { label: "Use existing knowledge base docs", value: "existing_docs" },
          { label: "New upload / Manual text context", value: "new_upload" }
        ]
      }
    }]
  };
}

export const saveFAQs = createAsyncThunk(
  'faqGenerator/saveFAQs',
  async (faqs: FAQItem[], { rejectWithValue }) => {
    try {
      const response = await axios.post('http://localhost:8000/api/dashboard/faq-generator/save', { faqs }, { headers: { Authorization: `Bearer ${localStorage.getItem("supportos_token")}` } });
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.detail || 'Failed to save FAQs');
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
    },
    setDocIds: (state, action: PayloadAction<string[]>) => {
      state.selectedDocIds = action.payload;
      state.currentStep = 3;
    },
    updateFAQ: (state, action: PayloadAction<{ id: string; question?: string; answer?: string }>) => {
      const index = state.generatedFAQs.findIndex(f => f.id === action.payload.id);
      if (index !== -1) {
        state.generatedFAQs[index] = { ...state.generatedFAQs[index], ...action.payload };
      }
    },
    resetGenerator: (state) => {
      // Clear generation state but keep chat history
      state.currentStep = 1;
      state.selectedSource = null;
      state.selectedDocIds = [];
      state.generatedFAQs = [];
      
      // Append a fresh prompt to the existing history
      state.history.push({
        id: 'start-another-' + Date.now().toString(),
        role: 'assistant',
        content: "Awesome! Let's generate more FAQs. How would you like to start this time?",
        component: {
          type: 'choice_buttons',
          payload: {
            options: [
              { label: "Use existing knowledge base docs", value: "existing_docs" },
              { label: "New upload / Manual text context", value: "new_upload" }
            ]
          }
        },
        timestamp: new Date().toISOString()
      });
    },
    popStep: (state) => {
      if (state.history.length > 1) {
        // Find the last assistant message and previous user message to remove
        state.history.pop(); // Remove last assistant response
        if (state.history.length > 0 && state.history[state.history.length - 1].role === 'user') {
          state.history.pop(); // Remove the user action that triggered it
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
        // Add user message to history if prompt exists
        if (action.meta.arg?.prompt) {
          state.history.push({
            id: Date.now().toString(),
            role: 'user',
            content: action.meta.arg.prompt,
            timestamp: new Date().toISOString()
          });
        }
      })
      .addCase(fetchNextStep.fulfilled, (state, action: any) => {
        state.isLoading = false;
        
        // If the flow resets back to step 1 (e.g., from 'Discard' intent), we MUST clear previous selections
        if (action.payload.next_step === 1 && state.currentStep !== 1) {
          state.selectedSource = null;
          state.selectedDocIds = [];
          state.generatedFAQs = [];
        }

        state.currentStep = action.payload.next_step;
        
        // Add assistant response to history
        state.history.push({
          id: 'res-' + Date.now().toString(),
          role: 'assistant',
          content: action.payload.content || "Here's the next step:",
          component: action.payload.components[0],
          timestamp: new Date().toISOString()
        });

        // Update generated FAQs if the list is present
        const faqListComponent = action.payload.components.find((c: any) => c.type === 'faq_list');
        if (faqListComponent) {
          state.generatedFAQs = faqListComponent.payload.faqs;
        }
      })
      .addCase(fetchNextStep.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
});

export const { setSource, setDocIds, updateFAQ, resetGenerator, popStep } = faqGenerationSlice.actions;
export default faqGenerationSlice.reducer;
