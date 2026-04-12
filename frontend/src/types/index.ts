export interface Ticket {
  id: string;
  customer: string;
  customerEmail: string;
  subject: string;
  channel: "chat" | "voice" | "email";
  priority: "high" | "medium" | "low";
  status: "open" | "pending" | "resolved" | "escalated";
  assignee: string;
  created: string;
  updated: string;
  messages: TicketMessage[];
}

export interface TicketMessage {
  id: string;
  sender: "user" | "bot" | "agent";
  senderName: string;
  content: string;
  timestamp: string;
}

export interface Document {
  id: string;
  name: string;
  type: "pdf" | "docx" | "txt" | "csv" | "md";
  size: string;
  uploadDate: string;
  status: "processing" | "active" | "error";
  pages: number;
}

export interface FAQ {
  id: string;
  question: string;
  answer: string;
  category: string;
  tags: string[];
  order: number;
}

export interface FAQCategory {
  id: string;
  name: string;
  color: string;
}

export interface AnalyticsData {
  date: string;
  conversations: number;
  aiHandled: number;
  escalated: number;
  csat: number;
}

export interface KPIMetric {
  label: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
}

export interface WidgetConfig {
  accentColor: string;
  welcomeMessage: string;
  initialBotMessage: string;
  position: "bottom-right" | "bottom-left";
  showAvatar: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  role: string;
  org: string;
  plan: string;
  api_key?: string;
}
