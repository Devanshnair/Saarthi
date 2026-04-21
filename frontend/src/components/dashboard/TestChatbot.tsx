import { useState, useRef, useEffect } from "react";
import { MessageSquare, X, Send, Phone } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/store/authStore";

interface Message {
  role: "user" | "bot";
  content: string;
}

export default function TestChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: "bot", content: "Hi! This is a preview of your website chatbot. Try asking a question about your uploaded documents!" }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();
  
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };
  
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || !user?.api_key || isLoading) return;
    
    const userMsg = input.trim();
    setMessages(prev => [...prev, { role: "user", content: userMsg }]);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch(`http://localhost:8000/api/public/chat/${user.api_key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsg,
          visitor_id: "preview-tester" // Hardcoded test visitor ID
        })
      });
      
      if (res.ok) {
        const data = await res.json();
        setMessages(prev => [...prev, { role: "bot", content: data.answer }]);
      } else {
        setMessages(prev => [...prev, { role: "bot", content: "Error: Could not retrieve answer." }]);
      }
    } catch (e) {
      setMessages(prev => [...prev, { role: "bot", content: "Network error fetching answer." }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleTriggerCall = async () => {
    try {
      const token = localStorage.getItem("supportos_token");
      const res = await fetch(`http://localhost:8000/api/public/voice/twilio/trigger-test-call`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (res.ok) {
        toast.success("Test call triggered! Check your phone.");
      } else {
        const err = await res.json();
        toast.error(`Call failed: ${err.detail || "Unknown error"}`);
      }
    } catch (e) {
      toast.error("Network error triggering call.");
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {isOpen && (
        <div className="bg-surface border border-[#2A2A2A] rounded-lg shadow-xl w-80 sm:w-96 h-[500px] mb-4 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-surface-2 p-4 border-b border-[#2A2A2A] flex justify-between items-center">
            <div>
              <h3 className="text-foreground font-semibold text-sm">Test Chatbot</h3>
              <p className="text-xs text-muted-foreground">{user?.org} Preview</p>
            </div>
            <div className="flex items-center gap-2">
              <button 
                onClick={handleTriggerCall}
                title="Trigger Test Call"
                className="text-muted-foreground hover:text-pop transition-colors"
              >
                <Phone size={18} />
              </button>
              <button onClick={() => setIsOpen(false)} className="text-muted-foreground hover:text-foreground">
                <X size={18} />
              </button>
            </div>
          </div>
          
          {/* Chat History */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[80%] rounded-lg p-3 text-sm ${
                  msg.role === "user" ? "bg-pop text-primary-foreground" : "bg-surface-2 text-foreground border border-[#2A2A2A]"
                }`}>
                  {msg.content}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-surface-2 text-foreground border border-[#2A2A2A] max-w-[80%] rounded-lg p-3 text-sm flex gap-1">
                  <span className="animate-bounce">.</span>
                  <span className="animate-bounce delay-100">.</span>
                  <span className="animate-bounce delay-200">.</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          
          {/* Input Area */}
          <div className="p-3 bg-surface-2 border-t border-[#2A2A2A] flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="Ask anything..."
              className="flex-1 bg-surface border border-[#2A2A2A] rounded-md px-3 py-2 text-sm focus:outline-none focus:border-pop"
            />
            <button onClick={handleSend} disabled={!input || isLoading} className="bg-pop text-primary-foreground p-2 rounded-md hover:bg-pop-muted disabled:opacity-50">
              <Send size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Toggle Button */}
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="bg-pop hover:bg-pop-muted text-primary-foreground shadow-lg flex items-center justify-center rounded-full w-14 h-14 transition-all"
      >
        {isOpen ? <X size={24} /> : <MessageSquare size={24} />}
      </button>
    </div>
  );
}