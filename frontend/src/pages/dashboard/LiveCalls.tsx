import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/store/authStore";
import { motion } from "framer-motion";
import TopBar from "@/components/layout/TopBar";
import { Phone, User, Bot, Clock, Activity } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface TranscriptItem {
  call_sid: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

interface CallSession {
  call_sid: string;
  messages: TranscriptItem[];
  startTime: Date;
}

export default function LiveCalls() {
  const { user } = useAuth();
  const [activeCalls, setActiveCalls] = useState<Record<string, CallSession>>({});
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!user?.id) return;

    // Construct WebSocket URL from the VITE_BACKEND_URL environment variable
    const backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";
    const wsBase = backendUrl.replace(/^http/, "ws"); // Correctly handles http -> ws and https -> wss
    const wsUrl = `${wsBase}/api/public/voice/ws/live-calls/${user.id}`;

    console.log("Connecting to WebSocket:", wsUrl);
    const socket = new WebSocket(wsUrl);
    socketRef.current = socket;

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === "transcript") {
        setActiveCalls((prev) => {
          const sid = data.call_sid;
          const existing = prev[sid] || { call_sid: sid, messages: [], startTime: new Date() };
          
          // Logic to handle partial vs final:
          // If we receive a final message (is_partial: false), we add it.
          // If we receive a partial message (is_partial: true), we replace the last partial or add it.
          
          let newMessages = [...existing.messages];
          const lastIdx = newMessages.length - 1;
          const lastMsg = newMessages[lastIdx];

          if (data.is_partial) {
            if (lastMsg && lastMsg.role === "user" && (lastMsg as any).is_partial) {
              // Update existing partial
              newMessages[lastIdx] = data;
            } else {
              // Add new partial
              newMessages.push(data);
            }
          } else {
            // Final result: if last was partial from user, replace it.
            if (data.role === "user" && lastMsg && lastMsg.role === "user" && (lastMsg as any).is_partial) {
              newMessages[lastIdx] = data;
            } else {
              newMessages.push(data);
            }
          }

          return {
            ...prev,
            [sid]: { ...existing, messages: newMessages },
          };
        });
      }
    };

    socket.onclose = () => {
      console.log("WebSocket disconnected");
    };

    return () => {
      socket.close();
    };
  }, [user?.id]);

  const sortedSids = Object.keys(activeCalls).sort(
    (a, b) => activeCalls[b].startTime.getTime() - activeCalls[a].startTime.getTime()
  );

  return (
    <>
      <TopBar title="Live Voice Monitoring" />
      <main className="flex-1 overflow-y-auto p-8">
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ duration: 0.4 }}
          className="max-w-7xl mx-auto space-y-8"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-display font-bold text-foreground">Active Call Feed</h2>
              <p className="text-muted-foreground mt-1">Real-time transcripts from your voice support agent.</p>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 bg-pop-faint rounded-full border border-pop/20 shadow-sm">
              <Activity className="w-4 h-4 text-pop animate-pulse" />
              <span className="text-sm font-medium text-pop">{Object.keys(activeCalls).length} Calls Active</span>
            </div>
          </div>

          {sortedSids.length === 0 ? (
            <Card className="border-dashed border-2 bg-transparent py-24">
              <CardContent className="flex flex-col items-center justify-center text-center">
                <div className="w-20 h-20 rounded-full bg-secondary flex items-center justify-center mb-6">
                  <Phone className="w-10 h-10 text-muted-foreground" />
                </div>
                <h3 className="text-xl font-medium text-foreground">Waiting for incoming calls...</h3>
                <p className="text-muted-foreground max-w-xs mt-2">
                  Transcripts will appear here automatically when your AI agent is handling a call.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
              {sortedSids.map((sid) => (
                <CallCard key={sid} call={activeCalls[sid]} />
              ))}
            </div>
          )}
        </motion.div>
      </main>
    </>
  );
}

function CallCard({ call }: { call: CallSession }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [call.messages]);

  return (
    <Card className="bg-[#111] border-[#2A2A2A] h-[500px] flex flex-col overflow-hidden">
      <CardHeader className="border-b border-[#222] py-4 flex flex-row items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-pop/10 flex items-center justify-center">
            <Phone className="w-5 h-5 text-pop" />
          </div>
          <div>
            <CardTitle className="text-base font-semibold">Call {call.call_sid.slice(-6).toUpperCase()}</CardTitle>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="w-3 h-3" />
              <span>{call.startTime.toLocaleTimeString()}</span>
            </div>
          </div>
        </div>
        <Badge variant="outline" className="border-pop/30 text-pop bg-pop/5">Live</Badge>
      </CardHeader>
      
      <CardContent 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-6 space-y-4 scrollbar-thin scrollbar-thumb-[#333] scrollbar-track-transparent"
      >
        {call.messages.map((msg, idx) => (
          <div 
            key={idx} 
            className={`flex gap-3 ${msg.role === 'assistant' ? 'flex-row' : 'flex-row-reverse'}`}
          >
            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
              msg.role === 'assistant' ? 'bg-pop/20 text-pop' : 'bg-secondary text-foreground'
            }`}>
              {msg.role === 'assistant' ? <Bot size={14} /> : <User size={14} />}
            </div>
            <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm transition-all duration-300 ${
              msg.role === 'assistant' 
                ? 'bg-[#1A1A1A] text-foreground rounded-tl-none' 
                : 'bg-pop text-primary-foreground rounded-tr-none shadow-lg shadow-pop/20'
            } ${(msg as any).is_partial ? 'opacity-70 italic' : ''}`}>
              {msg.content}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
