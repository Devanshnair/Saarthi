import { configureStore } from '@reduxjs/toolkit';
import faqGeneratorReducer from './faqGenerationSlice';

export const store = configureStore({
  reducer: {
    faqGenerator: faqGeneratorReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
