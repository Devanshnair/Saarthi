import type { Ticket, Document, FAQ, FAQCategory, AnalyticsData, User, WidgetConfig } from "@/types";

export const demoUser: User = {
  id: "1",
  name: "Alex Morgan",
  email: "demo@acme.com",
  role: "Admin",
  org: "Acme Inc.",
  plan: "Pro",
};

export const mockTickets: Ticket[] = [
  { id: "TKT-001", customer: "Sarah Chen", customerEmail: "sarah@example.com", subject: "Refund not processed after 7 days", channel: "chat", priority: "high", status: "open", assignee: "Alex Morgan", created: "2026-04-10T09:00:00Z", updated: "2026-04-10T14:30:00Z", messages: [
    { id: "m1", sender: "user", senderName: "Sarah Chen", content: "Hi, I requested a refund a week ago but haven't received it yet. Order #45231.", timestamp: "2026-04-10T09:00:00Z" },
    { id: "m2", sender: "bot", senderName: "AI Assistant", content: "I can see your refund request for Order #45231. Let me check the status for you.", timestamp: "2026-04-10T09:00:05Z" },
    { id: "m3", sender: "bot", senderName: "AI Assistant", content: "It appears the refund is still being processed. Typical processing time is 5-10 business days. I'm escalating this to our team for faster resolution.", timestamp: "2026-04-10T09:00:10Z" },
  ]},
  { id: "TKT-002", customer: "James Wilson", customerEmail: "james@example.com", subject: "Can't log into my account", channel: "email", priority: "medium", status: "pending", assignee: "Priya Sharma", created: "2026-04-09T11:20:00Z", updated: "2026-04-10T08:00:00Z", messages: [] },
  { id: "TKT-003", customer: "Maria Garcia", customerEmail: "maria@example.com", subject: "Wrong item delivered", channel: "chat", priority: "high", status: "escalated", assignee: "Alex Morgan", created: "2026-04-09T15:45:00Z", updated: "2026-04-10T12:00:00Z", messages: [] },
  { id: "TKT-004", customer: "David Kim", customerEmail: "david@example.com", subject: "Discount code not working", channel: "chat", priority: "low", status: "resolved", assignee: "Priya Sharma", created: "2026-04-08T10:00:00Z", updated: "2026-04-08T11:30:00Z", messages: [] },
  { id: "TKT-005", customer: "Emily Brown", customerEmail: "emily@example.com", subject: "Shipping delay on express order", channel: "voice", priority: "high", status: "open", assignee: "Alex Morgan", created: "2026-04-10T13:00:00Z", updated: "2026-04-10T13:30:00Z", messages: [] },
  { id: "TKT-006", customer: "Michael Lee", customerEmail: "michael@example.com", subject: "Product warranty claim", channel: "email", priority: "medium", status: "pending", assignee: "Priya Sharma", created: "2026-04-07T09:00:00Z", updated: "2026-04-09T16:00:00Z", messages: [] },
  { id: "TKT-007", customer: "Lisa Anderson", customerEmail: "lisa@example.com", subject: "How to change delivery address", channel: "chat", priority: "low", status: "resolved", assignee: "AI Bot", created: "2026-04-10T08:15:00Z", updated: "2026-04-10T08:16:00Z", messages: [] },
  { id: "TKT-008", customer: "Robert Taylor", customerEmail: "robert@example.com", subject: "Bulk order inquiry", channel: "email", priority: "medium", status: "open", assignee: "Alex Morgan", created: "2026-04-10T10:00:00Z", updated: "2026-04-10T10:00:00Z", messages: [] },
  { id: "TKT-009", customer: "Anna Martinez", customerEmail: "anna@example.com", subject: "Subscription cancellation", channel: "chat", priority: "medium", status: "resolved", assignee: "AI Bot", created: "2026-04-06T14:00:00Z", updated: "2026-04-06T14:05:00Z", messages: [] },
  { id: "TKT-010", customer: "Chris Johnson", customerEmail: "chris@example.com", subject: "Missing items in order", channel: "voice", priority: "high", status: "escalated", assignee: "Alex Morgan", created: "2026-04-10T11:00:00Z", updated: "2026-04-10T15:00:00Z", messages: [] },
  { id: "TKT-011", customer: "Sophie Davis", customerEmail: "sophie@example.com", subject: "Payment failed at checkout", channel: "chat", priority: "medium", status: "pending", assignee: "Priya Sharma", created: "2026-04-09T16:30:00Z", updated: "2026-04-10T09:00:00Z", messages: [] },
  { id: "TKT-012", customer: "Tom White", customerEmail: "tom@example.com", subject: "Size exchange request", channel: "email", priority: "low", status: "resolved", assignee: "AI Bot", created: "2026-04-05T12:00:00Z", updated: "2026-04-05T12:10:00Z", messages: [] },
];

export const mockDocuments: Document[] = [
  { id: "doc-1", name: "Refund Policy.pdf", type: "pdf", size: "2.4 MB", uploadDate: "2026-03-15", status: "active", pages: 12 },
  { id: "doc-2", name: "Shipping Guide.docx", type: "docx", size: "1.1 MB", uploadDate: "2026-03-20", status: "active", pages: 8 },
  { id: "doc-3", name: "Product Manual.pdf", type: "pdf", size: "5.7 MB", uploadDate: "2026-04-01", status: "active", pages: 45 },
  { id: "doc-4", name: "Terms of Service.txt", type: "txt", size: "0.3 MB", uploadDate: "2026-04-05", status: "processing", pages: 6 },
];

export const mockFAQCategories: FAQCategory[] = [
  { id: "cat-1", name: "Orders", color: "#3B82F6" },
  { id: "cat-2", name: "Account", color: "#22C55E" },
  { id: "cat-3", name: "Returns", color: "#F59E0B" },
];

export const mockFAQs: FAQ[] = [
  { id: "faq-1", question: "How do I track my order?", answer: "You can track your order by logging into your account and visiting the 'My Orders' section. Click on the order you want to track and you'll see real-time shipping updates.", category: "Orders", tags: ["tracking", "shipping"], order: 1 },
  { id: "faq-2", question: "What payment methods do you accept?", answer: "We accept Visa, Mastercard, American Express, PayPal, and Apple Pay. All transactions are secured with 256-bit SSL encryption.", category: "Orders", tags: ["payment", "checkout"], order: 2 },
  { id: "faq-3", question: "How do I reset my password?", answer: "Click 'Forgot Password' on the login page, enter your email address, and we'll send you a reset link. The link expires in 24 hours.", category: "Account", tags: ["password", "login"], order: 3 },
  { id: "faq-4", question: "Can I change my email address?", answer: "Yes! Go to Account Settings > Profile and click 'Edit' next to your email. You'll need to verify the new email address.", category: "Account", tags: ["email", "profile"], order: 4 },
  { id: "faq-5", question: "What is your return policy?", answer: "We offer a 30-day return policy for all unused items in original packaging. Refunds are processed within 5-10 business days after we receive the item.", category: "Returns", tags: ["refund", "return"], order: 5 },
  { id: "faq-6", question: "How do I initiate a return?", answer: "Go to 'My Orders', select the order, click 'Return Item', choose a reason, and print the prepaid shipping label. Drop it off at any authorized carrier location.", category: "Returns", tags: ["return", "shipping"], order: 6 },
  { id: "faq-7", question: "Do you offer free shipping?", answer: "Yes! We offer free standard shipping on all orders over $50. Express and overnight shipping options are available at checkout for an additional fee.", category: "Orders", tags: ["shipping", "free"], order: 7 },
  { id: "faq-8", question: "How do I delete my account?", answer: "Go to Account Settings > Privacy and click 'Delete Account'. Please note this action is permanent and all your data will be removed within 30 days.", category: "Account", tags: ["delete", "privacy"], order: 8 },
];

export const generateAnalyticsData = (): AnalyticsData[] => {
  const data: AnalyticsData[] = [];
  for (let i = 29; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const conversations = Math.floor(Math.random() * 80) + 40;
    const aiHandled = Math.floor(conversations * (0.6 + Math.random() * 0.2));
    data.push({
      date: date.toISOString().split("T")[0],
      conversations,
      aiHandled,
      escalated: conversations - aiHandled,
      csat: Math.floor(80 + Math.random() * 15),
    });
  }
  return data;
};

export const analyticsData = generateAnalyticsData();

export const topQuestions = [
  { question: "How do I track my order?", count: 234 },
  { question: "What is your return policy?", count: 189 },
  { question: "How do I reset my password?", count: 156 },
  { question: "Do you offer free shipping?", count: 134 },
  { question: "How do I contact support?", count: 98 },
];

export const defaultWidgetConfig: WidgetConfig = {
  accentColor: "#C8FF00",
  welcomeMessage: "Hi! How can I help you today?",
  initialBotMessage: "Welcome to Acme Inc. support. Ask me anything about your orders, returns, or account!",
  position: "bottom-right",
  showAvatar: true,
};
