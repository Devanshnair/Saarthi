import { useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import TopBar from "@/components/layout/TopBar";
import { Upload, Eye, Trash2, File, Loader2 } from "lucide-react";
import { toast } from "sonner";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";

const typeIcons: Record<string, string> = { pdf: "📄", docx: "📝", txt: "📃", csv: "📊", md: "📋" };

const statusClasses: Record<string, string> = {
  active: "bg-success/20 text-success",
  processing: "bg-warning/20 text-warning",
  pending: "bg-warning/20 text-warning",
  error: "bg-danger/20 text-danger",
};

interface BackendDoc {
  id: number;
  file_name: string;
  file_type: string;
  storage_path: string;
  status: string;
  uploaded_at: string;
}

const fetchDocs = async (): Promise<BackendDoc[]> => {
  const token = localStorage.getItem("supportos_token");
  const res = await fetch(`${BACKEND_URL}/documents`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to load documents");
  return res.json();
};

export default function DocumentsPage() {
  const queryClient = useQueryClient();
  const [dragOver, setDragOver] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Poll every 4 s while any document is still pending/processing, stop when all are active
  const { data: docs = [], isLoading } = useQuery<BackendDoc[]>({
    queryKey: ["documents"],
    queryFn: fetchDocs,
    refetchInterval: (query) => {
      const data = query.state.data;
      const hasPending = data?.some((d) =>
        ["pending", "processing"].includes(d.status)
      );
      return hasPending ? 4000 : false;
    },
  });

  const handleDelete = async (docId: number) => {
    if (!confirm("Are you sure you want to delete this document? This will also remove it from the AI's knowledge base.")) return;
    
    try {
      const token = localStorage.getItem("supportos_token");
      const res = await fetch(`${BACKEND_URL}/documents/${docId}`, {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${token}` }
      });
      
      if (res.ok) {
        toast.success("Document deleted successfully");
        queryClient.invalidateQueries({ queryKey: ["documents"] });
      } else {
        const err = await res.json();
        toast.error(`Delete failed: ${err.detail || "Unknown error"}`);
      }
    } catch (e) {
      console.error(e);
      toast.error("Network error during delete");
    }
  };

  const handleFilesSelected = (files: FileList | File[]) => {
    const validFiles: File[] = [];
    Array.from(files).forEach(file => {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (["pdf", "docx", "txt", "csv", "md"].includes(ext || "")) {
        validFiles.push(file);
      } else {
        toast.error(`File type .${ext} is not supported: ${file.name}`);
      }
    });
    setStagedFiles(prev => [...prev, ...validFiles]);
  };

  const removeStagedFile = (index: number) => {
    setStagedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const confirmUpload = async () => {
    if (stagedFiles.length === 0) return;
    setIsUploading(true);

    let successCount = 0;
    try {
      const token = localStorage.getItem("supportos_token");
      await Promise.all(stagedFiles.map(async (file) => {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch(`${BACKEND_URL}/upload_document`, {
          method: "POST",
          headers: { "Authorization": `Bearer ${token}` },
          body: formData,
        });

        if (res.ok) {
          successCount++;
        } else {
          const err = await res.json();
          toast.error(`Upload failed for ${file.name}: ${err.detail || "Unknown error"}`);
        }
      }));

      if (successCount > 0) {
        toast.success(`Successfully queued ${successCount} document(s) for AI indexing.`);
        setStagedFiles([]);
        queryClient.invalidateQueries({ queryKey: ["documents"] });
      }
    } catch (e) {
      console.error(e);
      toast.error("Network error during upload");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <>
      <TopBar title="Knowledge Base" />
      <main className="flex-1 overflow-y-auto p-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          
          {/* Hidden File Input */}
          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            accept=".pdf,.docx,.txt,.csv,.md"
            multiple
            onChange={(e) => {
              if (e.target.files?.length) handleFilesSelected(e.target.files);
            }}
          />

          {/* Upload Zone */}
          <div
            className={`border-2 border-dashed rounded-lg p-12 text-center transition-all duration-200 cursor-pointer ${
              dragOver ? "border-pop bg-pop-faint" : "border-[#2A2A2A] bg-surface"
            } ${isUploading ? "opacity-50 pointer-events-none" : "hover:bg-surface-2"}`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { 
              e.preventDefault(); 
              setDragOver(false);
              if (e.dataTransfer.files?.length) handleFilesSelected(e.dataTransfer.files);
            }}
            onClick={() => !isUploading && fileInputRef.current?.click()}
          >
            {isUploading ? (
              <Loader2 className="w-10 h-10 text-pop mx-auto mb-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <Upload className="w-10 h-10 text-muted-foreground mx-auto mb-4" strokeWidth={1.5} />
            )}
            <p className="text-foreground font-medium">
              {isUploading ? "Uploading & Indexing..." : "Drop your files here, or click to browse"}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 justify-center">
              {["PDF", "DOCX", "TXT", "CSV", "MD"].map((f) => (
                <span key={f} className="text-xs bg-surface-2 text-muted-foreground px-2 py-1 rounded">{f}</span>
              ))}
            </div>
          </div>

          {/* Staged Files Preview */}
          {stagedFiles.length > 0 && (
            <div className="mt-6 bg-surface border border-[#2A2A2A] rounded-lg p-4">
              <h3 className="text-sm font-medium mb-3">Queue ({stagedFiles.length} files selected)</h3>
              <ul className="space-y-2 mb-4">
                {stagedFiles.map((f, i) => (
                  <li key={i} className="flex justify-between items-center text-sm p-2 bg-surface-2 rounded-md">
                    <span className="truncate max-w-[80%]">{f.name}</span>
                    <button 
                      onClick={() => removeStagedFile(i)} 
                      disabled={isUploading}
                      className="text-danger hover:bg-danger/20 p-1.5 rounded disabled:opacity-50"
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                ))}
              </ul>
              <button 
                onClick={confirmUpload}
                disabled={isUploading}
                className="w-full flex justify-center items-center gap-2 bg-pop text-primary-foreground font-medium py-2 rounded-md hover:bg-pop-muted disabled:opacity-50 transition-colors"
              >
                {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {isUploading ? "Uploading..." : "Confirm & Analyze"}
              </button>
            </div>
          )}

          {/* Stats strip */}
          <div className="mt-6 grid sm:grid-cols-3 gap-4">
            <div className="bg-surface border border-[#2A2A2A] rounded-lg p-4">
              <p className="text-xs text-muted-foreground">Total Documents</p>
              <p className="text-lg font-display font-bold text-foreground mt-1">{docs.length}</p>
            </div>
            <div className="bg-surface border border-[#2A2A2A] rounded-lg p-4">
              <p className="text-xs text-muted-foreground">Active (Indexed)</p>
              <p className="text-lg font-display font-bold text-success mt-1">
                {docs.filter(d => d.status === "active").length}
              </p>
            </div>
             <div className="bg-surface border border-[#2A2A2A] rounded-lg p-4">
              <p className="text-xs text-muted-foreground">Processing / Pending</p>
              <p className="text-lg font-display font-bold text-warning mt-1">
                {docs.filter(d => ["processing", "pending"].includes(d.status)).length}
              </p>
            </div>
          </div>

          {/* Documents table */}
          {isLoading ? (
            <div className="mt-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>
          ) : docs.length === 0 ? (
            <div className="mt-12 text-center text-muted-foreground bg-surface py-12 rounded-lg border border-[#2A2A2A]">
              <File className="w-8 h-8 mx-auto mb-3 opacity-50" />
              <p>No documents uploaded yet.</p>
              <p className="text-xs mt-1">Upload a document above to train your AI agent.</p>
            </div>
          ) : (
            <div className="mt-6 bg-surface border border-[#2A2A2A] rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#2A2A2A]">
                    {["Name", "Type", "Uploaded", "Status", "Actions"].map((h) => (
                      <th key={h} className="text-left px-6 py-3 text-xs font-medium text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {docs.map((doc) => (
                    <tr key={doc.id} className="border-b border-[#1A1A1A] hover:bg-surface-2 transition-colors">
                      <td className="px-6 py-3 flex items-center gap-2">
                        <span>{typeIcons[doc.file_type] || "📄"}</span>
                        <a href={doc.storage_path} target="_blank" rel="noreferrer" className="text-foreground hover:underline max-w-[200px] truncate block" title={doc.file_name}>
                          {doc.file_name}
                        </a>
                      </td>
                      <td className="px-6 py-3 text-muted-foreground uppercase text-xs">{doc.file_type}</td>
                      <td className="px-6 py-3 text-muted-foreground">{new Date(doc.uploaded_at).toLocaleDateString()}</td>
                      <td className="px-6 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusClasses[doc.status] || statusClasses['error']} flex items-center gap-1.5 w-max`}>
                          {["pending", "processing"].includes(doc.status) && <Loader2 className="w-3 h-3 animate-spin pt-[1px]" />}
                          {doc.status}
                        </span>
                      </td>
                      <td className="px-6 py-3 flex gap-2">
                        <a href={doc.storage_path} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground transition-colors" aria-label="Preview">
                          <Eye size={16} />
                        </a>
                        <button 
                          onClick={() => handleDelete(doc.id)}
                          className="text-muted-foreground hover:text-danger transition-colors" 
                          aria-label="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
      </main>
    </>
  );
}
