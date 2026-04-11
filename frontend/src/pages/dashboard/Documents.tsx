import { useState } from "react";
import { motion } from "framer-motion";
import TopBar from "@/components/layout/TopBar";
import { mockDocuments } from "@/data/mockData";
import { Upload, FileText, File, Eye, Trash2 } from "lucide-react";
import type { Document } from "@/types";

const typeIcons: Record<string, string> = { pdf: "📄", docx: "📝", txt: "📃", csv: "📊", md: "📋" };

const statusClasses: Record<string, string> = {
  active: "bg-success/20 text-success",
  processing: "bg-warning/20 text-warning",
  error: "bg-danger/20 text-danger",
};

export default function DocumentsPage() {
  const [docs] = useState<Document[]>(mockDocuments);
  const [dragOver, setDragOver] = useState(false);

  return (
    <>
      <TopBar title="Documents" />
      <main className="flex-1 overflow-y-auto p-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          {/* Upload Zone */}
          <div
            className={`border-2 border-dashed rounded-lg p-12 text-center transition-all duration-200 ${
              dragOver ? "border-pop bg-pop-faint" : "border-[#2A2A2A] bg-surface"
            }`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); }}
          >
            <Upload className="w-10 h-10 text-muted-foreground mx-auto mb-4" strokeWidth={1.5} />
            <p className="text-foreground font-medium">Drop your files here, or click to browse</p>
            <div className="mt-3 flex flex-wrap gap-2 justify-center">
              {["PDF", "DOCX", "TXT", "CSV", "MD"].map((f) => (
                <span key={f} className="text-xs bg-surface-2 text-muted-foreground px-2 py-1 rounded">{f}</span>
              ))}
            </div>
          </div>

          {/* Stats strip */}
          <div className="mt-6 grid sm:grid-cols-4 gap-4">
            {[
              { label: "Total Documents", value: docs.length },
              { label: "Pages Indexed", value: docs.reduce((s, d) => s + d.pages, 0) },
              { label: "Last Updated", value: "6 days ago" },
              { label: "Storage Used", value: "9.5 MB" },
            ].map((s) => (
              <div key={s.label} className="bg-surface border border-[#2A2A2A] rounded-lg p-4">
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="text-lg font-display font-bold text-foreground mt-1">{s.value}</p>
              </div>
            ))}
          </div>

          {/* Documents table */}
          <div className="mt-6 bg-surface border border-[#2A2A2A] rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#2A2A2A]">
                  {["Name", "Type", "Size", "Uploaded", "Status", "Actions"].map((h) => (
                    <th key={h} className="text-left px-6 py-3 text-xs font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {docs.map((doc) => (
                  <tr key={doc.id} className="border-b border-[#1A1A1A] hover:bg-surface-2 transition-colors">
                    <td className="px-6 py-3 flex items-center gap-2">
                      <span>{typeIcons[doc.type]}</span>
                      <span className="text-foreground">{doc.name}</span>
                    </td>
                    <td className="px-6 py-3 text-muted-foreground uppercase text-xs">{doc.type}</td>
                    <td className="px-6 py-3 text-muted-foreground">{doc.size}</td>
                    <td className="px-6 py-3 text-muted-foreground">{doc.uploadDate}</td>
                    <td className="px-6 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusClasses[doc.status]}`}>{doc.status}</span>
                    </td>
                    <td className="px-6 py-3 flex gap-2">
                      <button className="text-muted-foreground hover:text-foreground transition-colors" aria-label="Preview">
                        <Eye size={16} />
                      </button>
                      <button className="text-muted-foreground hover:text-danger transition-colors" aria-label="Delete">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      </main>
    </>
  );
}
