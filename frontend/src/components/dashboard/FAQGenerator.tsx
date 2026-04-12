import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSelector, useDispatch } from 'react-redux';
import { RootState, AppDispatch } from '@/store';
import {
  fetchNextStep,
  setSource,
  setDocIds,
  setFaqCategory,
  resetGenerator,
  popStep,
  saveFAQs,
  type UIComponentBlock,
} from '@/store/faqGenerationSlice';
import { 
  Sparkles, FileText, Upload, ArrowRight, Loader2, Send, 
  CheckCircle2, ChevronDown, ChevronUp, Save, RotateCcw, 
  Undo2, User, Bot, Clock, BrainCircuit, Search, Eye, X, Check, Layers
} from 'lucide-react';

const CATEGORY_LABEL_BY_VALUE: Record<string, string> = {
  all: 'All categories',
  orders: 'Orders',
  account: 'Account',
  refunds: 'Refunds & billing',
  shipping: 'Shipping & delivery',
  technical: 'Technical',
};

function categoryLabelForSlug(slug: string): string {
  return CATEGORY_LABEL_BY_VALUE[slug] ?? slug;
}

function postgresCategoryForSave(slug: string | null): string {
  if (!slug || slug === 'all') return 'AI Generated';
  return categoryLabelForSlug(slug);
}

export default function FAQGenerator() {
  const dispatch = useDispatch<AppDispatch>();
  const { history, isLoading, error, selectedDocIds, faqCategory } = useSelector(
    (state: RootState) => state.faqGenerator
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [promptValue, setPromptValue] = useState("");
  const [docSearch, setDocSearch] = useState("");
  const [previewDoc, setPreviewDoc] = useState<any>(null);
  const [selectedFAQIds, setSelectedFAQIds] = useState<string[]>([]);
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const bootstrapStarted = useRef(false);

  const loadWizardBootstrap = useCallback(() => {
    void dispatch(fetchNextStep(undefined));
  }, [dispatch]);

  // Load step 1 from the server (server-driven UI)
  useEffect(() => {
    if (history.length > 0) return;
    if (bootstrapStarted.current) return;
    bootstrapStarted.current = true;
    loadWizardBootstrap();
  }, [history.length, loadWizardBootstrap]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history, isLoading]);

  const handleSourceSelect = (source: 'existing_docs' | 'new_upload') => {
    dispatch(setSource(source));
    dispatch(fetchNextStep({ prompt: `I'll use ${source === 'existing_docs' ? 'existing documents' : 'a new upload'}.` }));
  };

  const handleDocToggle = (docId: string) => {
    const newSelection = selectedDocIds.includes(docId) 
      ? selectedDocIds.filter(id => id !== docId)
      : [...selectedDocIds, docId];
    dispatch(setDocIds(newSelection));
  };

  const handleSelectAllDocs = (docs: any[]) => {
    if (selectedDocIds.length === docs.length) {
      dispatch(setDocIds([]));
    } else {
      dispatch(setDocIds(docs.map((d) => String(d.id))));
    }
  };

  const handleConfirmDocs = () => {
    if (selectedDocIds.length === 0) return;
    dispatch(fetchNextStep({ prompt: `I've selected ${selectedDocIds.length} document(s) for FAQ generation.` }));
  };

  const [isUploading, setIsUploading] = useState(false);

  const handleUploadAndAnalyze = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (queuedFiles.length === 0) return;
    
    setIsUploading(true);
    const uploadedDocIds: string[] = [];
    try {
      const token = localStorage.getItem("supportos_token");
      const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";
      
      // Upload each file
      for (const file of queuedFiles) {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch(`${BACKEND_URL}/upload_document`, {
          method: "POST",
          headers: { "Authorization": `Bearer ${token}` },
          body: formData,
        });
        if (res.ok) {
          const data = await res.json();
          uploadedDocIds.push(String(data.id));
        }
      }
      
      if (uploadedDocIds.length > 0) {
        dispatch(setDocIds(uploadedDocIds));
        // Small delay to ensure state updates before fetchNextStep
        setTimeout(() => {
          dispatch(fetchNextStep({ prompt: `Please extract FAQs from the ${uploadedDocIds.length} uploaded document(s).` }));
        }, 100);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsUploading(false);
      setQueuedFiles([]);
    }
  };

  const handlePromptSubmit = () => {
    if (!promptValue.trim()) return;
    dispatch(fetchNextStep({ prompt: promptValue }));
    setPromptValue("");
  };

  const handleCategorySelect = (value: string) => {
    const label = categoryLabelForSlug(value);
    dispatch(setFaqCategory(value));
    void dispatch(
      fetchNextStep({
        prompt: `Category: ${label}`,
      })
    );
  };

  const handleGoBack = () => {
    dispatch(popStep());
  };

  return (
    <div className="flex flex-col h-[750px] max-w-4xl mx-auto bg-surface border border-[#2A2A2A] rounded-xl overflow-hidden shadow-2xl relative">
      {/* Doc Preview Modal */}
      <AnimatePresence>
        {previewDoc && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-6"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-surface border border-[#333] w-full max-w-2xl rounded-xl overflow-hidden shadow-2xl flex flex-col h-full max-h-[600px]"
            >
              <div className="px-6 py-4 border-b border-[#2A2A2A] flex items-center justify-between bg-surface-2">
                <div className="flex items-center gap-3">
                  <FileText className="text-pop" size={20} />
                  <div>
                    <h4 className="text-sm font-semibold">{previewDoc.name}</h4>
                    <p className="text-[10px] text-muted-foreground uppercase">{previewDoc.size} • {previewDoc.type}</p>
                  </div>
                </div>
                <button onClick={() => setPreviewDoc(null)} className="p-2 hover:bg-surface-2 rounded-lg text-muted-foreground">
                  <X size={20} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-6 bg-[#0D0D0D] text-sm text-muted-foreground leading-relaxed">
                <div className="space-y-4 font-mono">
                  <p>[PREVIEW MODE]</p>
                  <p>This is a simulated preview of the document content. In a production environment, this would render the actual text extracted from the PDF or Word document for verification.</p>
                  <p>--- BEGIN CONTENT ---</p>
                  <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Satius est enim ad se reviviscere vitia mea et ad vitam redire. Quae cum dixisset, finem ille.</p>
                  <p>Atque haec ita sentio sic illud exordium est. Primum igitur, inquit, sic agam, ut ipsi auctori huius disciplinae placet: constituam, quid et quale sit id, de quo quaerimus, non quo modo, sed quo modo.</p>
                  <p>--- END CONTENT ---</p>
                </div>
              </div>
              <div className="p-4 border-t border-[#2A2A2A] bg-surface-2 flex justify-end gap-3">
                <button 
                  onClick={() => setPreviewDoc(null)}
                  className="px-4 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Close Preview
                </button>
                <button 
                  onClick={() => {
                    if (!selectedDocIds.includes(previewDoc.id)) handleDocToggle(previewDoc.id);
                    setPreviewDoc(null);
                  }}
                  className="px-4 py-2 bg-pop text-primary-foreground rounded-lg text-xs font-bold shadow-lg"
                >
                  {selectedDocIds.includes(previewDoc.id) ? 'Already Selected' : 'Select Document'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chat Header */}
      <div className="px-6 py-4 bg-surface-2 border-b border-[#2A2A2A] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-pop/10 rounded-full flex items-center justify-center">
            <BrainCircuit className="text-pop" size={20} />
          </div>
          <div>
            <h3 className="font-display font-semibold text-foreground">FAQ Architect</h3>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 bg-success rounded-full animate-pulse" />
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">AI Agent Online</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {history.length > 1 && (
            <button 
              onClick={handleGoBack}
              className="p-2 text-muted-foreground hover:text-foreground hover:bg-surface-2 rounded-lg transition-all flex items-center gap-2 text-sm"
              title="Go back to previous step"
            >
              <Undo2 size={18} />
              <span className="hidden sm:inline">Back</span>
            </button>
          )}
          <button 
            onClick={() => dispatch(resetGenerator())}
            className="p-2 text-muted-foreground hover:text-danger hover:bg-danger/10 rounded-lg transition-all"
            title="Reset Conversation"
          >
            <RotateCcw size={18} />
          </button>
        </div>
      </div>

      {/* Chat History Area */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-6 space-y-8 scroll-smooth"
      >
        <AnimatePresence mode="popLayout">
          {history.map((msg, idx) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.3 }}
              className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
            >
              <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center ${
                msg.role === 'user' ? 'bg-surface-2' : 'bg-pop/10'
              }`}>
                {msg.role === 'user' ? <User size={16} /> : <Bot size={16} className="text-pop" />}
              </div>

              <div className={`max-w-[85%] flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                {msg.content && (
                  <div className={`px-4 py-3 rounded-2xl text-[15px] leading-relaxed shadow-sm ${
                    msg.role === 'user' 
                      ? 'bg-pop text-primary-foreground rounded-tr-none' 
                      : 'bg-[#1A1A1A] border border-[#2A2A2A] text-foreground rounded-tl-none'
                  }`}>
                    {msg.content}
                  </div>
                )}

                {((): UIComponentBlock[] => {
                  if (msg.components?.length) return msg.components;
                  if (msg.component) return [msg.component];
                  return [];
                })().map((block, bi) => (
                  <div
                    key={`${msg.id}-ui-${bi}`}
                    className="mt-2 w-full max-w-2xl bg-surface-2 border border-[#2A2A2A] rounded-xl p-5 shadow-inner"
                  >
                    {block.type === 'choice_buttons' && (
                      <div className="space-y-4">
                        <p className="text-sm font-medium text-muted-foreground uppercase tracking-tight mb-2">
                          {(block.payload as { title?: string }).title || 'Select an option:'}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {(block.payload as { options: { value: string; label: string }[] }).options.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleSourceSelect(opt.value as 'existing_docs' | 'new_upload')}
                              className="flex items-center justify-between p-3.5 bg-surface border border-[#333] rounded-lg hover:border-pop hover:bg-pop/5 transition-all text-left group"
                            >
                              <div className="flex items-center gap-3">
                                {opt.value === 'existing_docs' ? <FileText size={18} /> : <Upload size={18} />}
                                <span className="text-sm font-medium">{opt.label}</span>
                              </div>
                              <ArrowRight size={14} className="opacity-0 group-hover:opacity-100 transition-all" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {block.type === 'category_selector' && (
                      <div className="space-y-4">
                        <div className="flex items-center gap-3 mb-1">
                          <div className="w-8 h-8 rounded-full bg-pop/10 flex items-center justify-center">
                            <Layers size={16} className="text-pop" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold">
                              {(block.payload as { title?: string }).title || 'FAQ category'}
                            </p>
                            {(block.payload as { description?: string }).description && (
                              <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                                {(block.payload as { description: string }).description}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(block.payload as { categories: { value: string; label: string }[] }).categories.map(
                            (opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => handleCategorySelect(opt.value)}
                                className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-left text-sm font-medium transition-all ${
                                  faqCategory === opt.value
                                    ? 'border-pop bg-pop/10 text-pop'
                                    : 'border-[#333] bg-surface hover:border-pop/50 text-foreground'
                                }`}
                              >
                                <span>{opt.label}</span>
                                <ArrowRight size={14} className="opacity-40" />
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    )}

                    {block.type === 'document_selector' && (
                      <div className="space-y-4">
                        <div className="flex flex-col gap-3">
                          <div className="flex items-center justify-between">
                            <h4 className="text-sm font-semibold">
                              {(block.payload as { title?: string }).title || 'Documents'} (
                              {(block.payload as { documents?: unknown[] }).documents?.length || 0})
                            </h4>
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() =>
                                  handleSelectAllDocs((block.payload as { documents: { id: string }[] }).documents || [])
                                }
                                className="text-[10px] text-pop hover:underline uppercase font-bold tracking-widest"
                              >
                                {selectedDocIds.length === (block.payload as { documents?: { id: string }[] }).documents?.length
                                  ? 'Deselect All'
                                  : 'Select All'}
                              </button>
                              <span className="text-[10px] text-muted-foreground uppercase">{selectedDocIds.length} Selected</span>
                            </div>
                          </div>

                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-faint" size={14} />
                            <input
                              type="text"
                              value={docSearch}
                              onChange={(e) => setDocSearch(e.target.value)}
                              placeholder="Search documents…"
                              className="w-full bg-surface border border-[#333] rounded-lg pl-9 pr-4 py-2 text-xs focus:outline-none focus:border-pop transition-all"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-1.5 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                          {(block.payload as { documents?: { id: string; name: string; type?: string; size?: string }[] })
                            .documents?.filter((doc) => doc.name.toLowerCase().includes(docSearch.toLowerCase()))
                            .map((doc) => (
                              <div
                                key={doc.id}
                                className={`flex items-center gap-3 p-2.5 rounded-lg border transition-all group ${
                                  selectedDocIds.includes(doc.id)
                                    ? 'bg-pop/5 border-pop/40 shadow-inner'
                                    : 'bg-surface border-[#333] hover:border-[#444]'
                                }`}
                              >
                                <div
                                  onClick={() => handleDocToggle(doc.id)}
                                  className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer transition-colors ${
                                    selectedDocIds.includes(doc.id) ? 'bg-pop border-pop' : 'border-[#444] bg-surface-2'
                                  }`}
                                >
                                  {selectedDocIds.includes(doc.id) && (
                                    <Check size={12} className="text-primary-foreground font-bold" />
                                  )}
                                </div>

                                <FileText size={16} className={selectedDocIds.includes(doc.id) ? 'text-pop' : 'text-muted-foreground'} />

                                <div className="flex-1 min-w-0 pointer-events-none">
                                  <p className="text-xs font-medium truncate">{doc.name}</p>
                                  <p className="text-[10px] text-muted-faint">
                                    {[doc.size, doc.type].filter(Boolean).join(' • ') || 'Indexed'}
                                  </p>
                                </div>

                                <div className="flex items-center gap-1 opacity-10 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button
                                    type="button"
                                    onClick={() => setPreviewDoc(doc)}
                                    className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-surface-2 rounded"
                                    title="Preview (filename only until preview API exists)"
                                  >
                                    <Eye size={14} />
                                  </button>
                                </div>
                              </div>
                            ))}
                        </div>

                        {selectedDocIds.length > 0 && (
                          <div className="pt-2 border-t border-[#333] flex justify-end">
                            <button
                              type="button"
                              onClick={handleConfirmDocs}
                              className="flex items-center gap-2 px-4 py-2 bg-pop text-primary-foreground rounded-lg text-xs font-bold shadow-lg hover:bg-pop-muted transition-all"
                            >
                              Confirm {selectedDocIds.length} Files <ArrowRight size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {block.type === 'input_prompt' && (
                      <div className="space-y-4">
                        <div className="flex items-center gap-3 mb-1">
                          <div className="w-8 h-8 rounded-full bg-pop/10 flex items-center justify-center">
                            <Sparkles size={16} className="text-pop" />
                          </div>
                          <p className="text-sm font-semibold">
                            {(block.payload as { title?: string; label?: string }).title ||
                              (block.payload as { label?: string }).label}
                          </p>
                        </div>

                        <div className="pl-11 space-y-4">
                          <div
                            className="p-6 border-2 border-dashed border-[#333] rounded-xl flex flex-col items-center justify-center text-center group hover:border-pop/30 hover:bg-pop/5 transition-all cursor-pointer relative overflow-hidden"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            <input
                              type="file"
                              ref={fileInputRef}
                              className="hidden"
                              multiple
                              accept=".pdf,.docx,.txt,.csv"
                              onChange={(e) => {
                                if (e.target.files && e.target.files.length > 0) {
                                  setQueuedFiles((prev) => [...prev, ...Array.from(e.target.files as FileList)]);
                                }
                              }}
                            />
                            <div className="w-12 h-12 bg-surface-2/50 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform shadow-inner">
                              <Upload size={20} className="text-muted-foreground group-hover:text-pop" />
                            </div>
                            <p className="text-xs font-medium text-foreground">Click to upload or drag & drop</p>
                            <p className="text-[10px] text-muted-foreground mt-1">PDF, DOCX, TXT (Max 10MB)</p>
                          </div>

                          {queuedFiles.length > 0 && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              className="bg-surface border border-[#333] rounded-lg p-3 space-y-3"
                            >
                              <h5 className="text-xs font-semibold flex items-center justify-between">
                                Ready for extraction
                                <span className="text-[10px] bg-pop/10 text-pop px-2 py-0.5 rounded-full">
                                  {queuedFiles.length} file(s)
                                </span>
                              </h5>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {queuedFiles.map((file, idx) => (
                                  <div
                                    key={`${file.name}-${idx}`}
                                    className="flex items-center gap-2 p-2 border border-[#2A2A2A] rounded bg-surface-2 text-[11px] group"
                                  >
                                    <FileText size={12} className="text-pop min-w-max" />
                                    <span className="truncate flex-1" title={file.name}>
                                      {file.name}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setQueuedFiles((prev) => prev.filter((_, i) => i !== idx));
                                      }}
                                      className="text-muted-foreground hover:text-danger opacity-0 group-hover:opacity-100 transition-opacity min-w-max p-1"
                                      title="Remove"
                                    >
                                      <X size={12} />
                                    </button>
                                  </div>
                                ))}
                              </div>
                              <button
                                type="button"
                                onClick={handleUploadAndAnalyze}
                                disabled={isLoading || isUploading}
                                className="w-full py-2 bg-pop text-primary-foreground font-bold text-xs rounded-md shadow-lg flex items-center justify-center gap-2 hover:bg-pop/90 transition-all disabled:opacity-70 disabled:grayscale"
                              >
                                {isUploading ? 'Uploading & Analyzing...' : 'Confirm & Analyze'} <ArrowRight size={14} />
                              </button>
                            </motion.div>
                          )}

                          <div className="flex items-start gap-3 p-3 bg-surface border border-[#333] rounded-lg">
                            <Clock size={16} className="text-muted-faint mt-0.5" />
                            <div>
                              <p className="text-[11px] font-medium text-muted-foreground">Or provide details in chat:</p>
                              <p className="text-[10px] text-muted-faint italic leading-relaxed mt-0.5">
                                {(block.payload as { description?: string }).description ||
                                  'Be as specific as possible for better extraction results.'}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {block.type === 'faq_list' && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-semibold">
                            Review Findings ({(block.payload as { faqs: { id?: string }[] }).faqs.length})
                          </h4>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const faqs = (block.payload as { faqs: { id?: string }[] }).faqs;
                                if (selectedFAQIds.length === faqs.length) {
                                  setSelectedFAQIds([]);
                                } else {
                                  setSelectedFAQIds(faqs.map((f, i) => f.id || `f-${i}`));
                                }
                              }}
                              className="text-[10px] text-pop hover:underline uppercase font-bold tracking-widest pl-2 pr-4"
                            >
                              {selectedFAQIds.length === (block.payload as { faqs: unknown[] }).faqs.length
                                ? 'Clear'
                                : 'Select All'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedFAQIds([]);
                                void dispatch(
                                  fetchNextStep({ prompt: 'Discard these drafts and try something else.' })
                                );
                              }}
                              className="text-xs bg-surface-2 text-foreground px-3 py-2 rounded-lg font-bold flex items-center border border-[#333] hover:bg-[#333] transition-all"
                            >
                              Discard
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const faqs = (block.payload as { faqs: { id?: string }[] }).faqs;
                                  const faqsToSave = faqs.filter((f, idx) =>
                                    selectedFAQIds.includes(f.id || `f-${idx}`)
                                  );
                                  await dispatch(
                                    saveFAQs({
                                      faqs: faqsToSave,
                                      defaultCategory: postgresCategoryForSave(faqCategory),
                                    })
                                  ).unwrap();
                                  const n = selectedFAQIds.length;
                                  void dispatch(fetchNextStep({ prompt: `Approve ${n} selected FAQs` }));
                                  setSelectedFAQIds([]);
                                } catch (e) {
                                  console.error(e);
                                }
                              }}
                              disabled={selectedFAQIds.length === 0}
                              className="text-xs bg-pop text-primary-foreground px-4 py-2 rounded-lg font-bold flex items-center gap-2 shadow-lg disabled:opacity-50 disabled:grayscale transition-all"
                            >
                              <Save size={14} /> Approve {selectedFAQIds.length > 0 ? selectedFAQIds.length : ''}
                            </button>
                          </div>
                        </div>
                        <div className="space-y-3 max-h-80 overflow-y-auto custom-scrollbar pr-2">
                          {(block.payload as { faqs: { id?: string; question: string; answer: string; category?: string }[] }).faqs?.map(
                            (faq, i) => (
                              <div
                                key={faq.id || i}
                                onClick={() => {
                                  const id = faq.id || `f-${i}`;
                                  setSelectedFAQIds((prev) =>
                                    prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                                  );
                                }}
                                className={`p-4 rounded-xl border transition-all cursor-pointer group flex gap-3 ${
                                  selectedFAQIds.includes(faq.id || `f-${i}`)
                                    ? 'bg-pop/5 border-pop/40 shadow-inner'
                                    : 'bg-surface border-[#333] hover:border-[#444]'
                                }`}
                              >
                                <div
                                  className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center transition-colors flex-shrink-0 ${
                                    selectedFAQIds.includes(faq.id || `f-${i}`)
                                      ? 'bg-pop border-pop'
                                      : 'border-[#444] bg-surface-2'
                                  }`}
                                >
                                  {selectedFAQIds.includes(faq.id || `f-${i}`) && (
                                    <Check size={12} className="text-primary-foreground font-bold" />
                                  )}
                                </div>
                                <div className="flex-1">
                                  <p className="font-semibold text-[13px] text-foreground mb-1.5 flex items-center justify-between">
                                    Q: {faq.question}
                                    <span className="text-[10px] bg-surface-2 text-muted-foreground px-2 py-0.5 rounded-full uppercase tracking-tighter">
                                      {faq.category || 'General'}
                                    </span>
                                  </p>
                                  <p className="text-muted-foreground text-xs leading-relaxed">A: {faq.answer}</p>
                                </div>
                              </div>
                            )
                          )}
                        </div>
                      </div>
                    )}

                    {block.type === 'confirmation' && (
                      <div className="text-center py-4">
                        <div className="w-12 h-12 bg-success/10 rounded-full flex items-center justify-center mx-auto mb-3">
                          <CheckCircle2 className="text-success" size={24} />
                        </div>
                        <p className="text-sm font-medium">{(block.payload as { message: string }).message}</p>
                        <button
                          type="button"
                          onClick={() => dispatch(resetGenerator())}
                          className="mt-4 text-xs text-pop hover:underline flex items-center justify-center gap-1 mx-auto"
                        >
                          <RotateCcw size={12} /> Start Another
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                
                <div className={`text-[10px] text-muted-foreground mt-1 flex items-center gap-1 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <Clock size={10} />
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </motion.div>
          ))}
          
          {isLoading && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex gap-4"
            >
              <div className="w-8 h-8 rounded-full bg-pop/10 flex items-center justify-center">
                <Bot size={16} className="text-pop" />
              </div>
              <div className="bg-[#1A1A1A] border border-[#2A2A2A] px-5 py-4 rounded-2xl rounded-tl-none w-full max-w-[280px]">
                <div className="flex items-center gap-3 mb-2">
                  <Loader2 size={16} className="animate-spin text-pop" />
                  <span className="text-sm font-semibold tracking-wide text-foreground">Processing...</span>
                </div>
                <div className="space-y-2 mt-3">
                  <div className="h-1.5 bg-surface-2 rounded-full overflow-hidden">
                    <div className="h-full bg-pop/50 rounded-full animate-pulse w-2/3"></div>
                  </div>
                  <p className="text-[10px] text-muted-foreground italic text-center w-full block">Analyzing content and semantic mapping...</p>
                </div>
              </div>
            </motion.div>
          )}

          {error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center gap-2">
              <div className="bg-danger/10 text-danger text-xs px-4 py-2 rounded-full border border-danger/20">
                {error}
              </div>
              {history.length === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    bootstrapStarted.current = false;
                    loadWizardBootstrap();
                  }}
                  className="text-xs text-pop hover:underline"
                >
                  Retry
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Chat Input Bar */}
      <div className="px-6 py-4 bg-surface-2 border-t border-[#2A2A2A]">
        <div className="relative flex items-center gap-3">
          <div className="hidden sm:flex flex-shrink-0 w-10 h-10 bg-surface border border-[#333] rounded-xl items-center justify-center text-muted-foreground shadow-inner">
            <User size={18} />
          </div>
          <div className="relative flex-1">
            <input
              type="text"
              value={promptValue}
              onChange={(e) => setPromptValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handlePromptSubmit()}
              placeholder="Type your message or ask a question..."
              disabled={isLoading}
              className="w-full bg-surface border border-[#333] rounded-xl pl-4 pr-12 py-3.5 text-sm text-foreground placeholder:text-muted-faint focus:outline-none focus:border-pop focus:ring-1 focus:ring-pop/30 transition-all disabled:opacity-50 shadow-sm"
            />
            <button
              onClick={handlePromptSubmit}
              disabled={!promptValue.trim() || isLoading}
              className={`absolute right-2 top-1.5 bottom-1.5 px-3 rounded-lg transition-all flex items-center justify-center ${
                promptValue.trim() && !isLoading 
                  ? 'bg-pop text-primary-foreground shadow-lg hover:bg-pop-muted active:scale-95' 
                  : 'bg-surface-2 text-muted-faint'
              }`}
            >
              <Send size={18} />
            </button>
          </div>
        </div>
        <div className="mt-2.5 flex items-center justify-between px-1">
           <div className="flex items-center gap-4">
              <p className="text-[10px] text-muted-foreground italic flex items-center gap-1">
                <BrainCircuit size={10} /> Extract FAQs, generate new ones, or select a source.
              </p>
           </div>
           {isLoading && (
              <span className="flex items-center gap-1.5 text-[10px] text-pop font-semibold uppercase tracking-wider animate-pulse">
                <span className="w-1.5 h-1.5 bg-pop rounded-full" />
                AI Architect is active
              </span>
           )}
        </div>
      </div>
    </div>
  );
}
