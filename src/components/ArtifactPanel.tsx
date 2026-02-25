"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useMeetingRoom } from "@/context/MeetingRoomContext";
import { X, Download, FileText, ImageIcon } from "lucide-react";

export default function ArtifactPanel() {
    const { artifacts, activeConcept, activeBrief } = useMeetingRoom();
    const [selectedImage, setSelectedImage] = useState<any | null>(null);
    const [activeTab, setActiveTab] = useState<"gallery" | "brief">("gallery");
    const briefRef = useRef<HTMLDivElement>(null);

    // Close on Escape key
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setSelectedImage(null);
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, []);

    // Helper to download image
    const handleDownload = (imageUrl: string, promptText: string) => {
        const link = document.createElement("a");
        link.href = imageUrl;
        // Make the filename clean based on prompt if available
        const cleanName = promptText ? promptText.slice(0, 15).replace(/[^a-z0-9]/gi, '_').toLowerCase() : "concept";
        link.download = `${cleanName}_art.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // Helper to download the brief as a text file
    // Helper to download the brief as a PDF file
    const handleDownloadBrief = async () => {
        if (!activeBrief || !briefRef.current) return;

        try {
            // Import html2pdf dynamically to avoid SSR issues in Next.js
            const html2pdf = (await import('html2pdf.js')).default;
            const element = briefRef.current;

            const opt: any = {
                margin: 10,
                filename: `creative_brief_${new Date().toISOString().split('T')[0]}.pdf`,
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: { scale: 2, useCORS: true },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
            };

            html2pdf().set(opt).from(element).save();
        } catch (error) {
            console.error("Failed to generate PDF:", error);
        }
    };

    return (
        <div className="flex flex-col h-full w-full bg-zinc-50/50 dark:bg-zinc-900/10 relative">
            <div className="flex items-center justify-between border-b border-black/5 dark:border-white/5 p-4 pb-0">
                <div className="flex gap-6">
                    <button
                        onClick={() => setActiveTab("gallery")}
                        className={`pb-3 text-sm font-medium transition-colors relative ${activeTab === "gallery" ? "text-black dark:text-white" : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"}`}
                    >
                        <div className="flex items-center gap-2">
                            <ImageIcon size={16} />
                            <span>Gallery</span>
                        </div>
                        {activeTab === "gallery" && (
                            <motion.div layoutId="tab-indicator" className="absolute bottom-0 left-0 right-0 h-0.5 bg-black dark:bg-white rounded-t-full" />
                        )}
                    </button>
                    <button
                        onClick={() => setActiveTab("brief")}
                        className={`pb-3 text-sm font-medium transition-colors relative ${activeTab === "brief" ? "text-black dark:text-white" : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"}`}
                    >
                        <div className="flex items-center gap-2">
                            <FileText size={16} />
                            <span>Action Brief</span>
                            {activeBrief && (
                                <span className="flex h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
                            )}
                        </div>
                        {activeTab === "brief" && (
                            <motion.div layoutId="tab-indicator" className="absolute bottom-0 left-0 right-0 h-0.5 bg-black dark:bg-white rounded-t-full" />
                        )}
                    </button>
                </div>

                {activeConcept && activeTab === "gallery" && (
                    <span className="text-xs font-medium text-zinc-500 max-w-[200px] truncate pb-3">
                        {activeConcept}
                    </span>
                )}
            </div>

            <div className="flex-1 overflow-y-auto p-6">
                <AnimatePresence mode="wait">
                    {activeTab === "gallery" ? (
                        <motion.div
                            key="gallery"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            transition={{ duration: 0.2 }}
                            className="h-full"
                        >
                            {artifacts.length === 0 ? (
                                <div className="flex h-full items-center justify-center">
                                    <div className="text-center text-zinc-500">
                                        <p className="mb-2">No concept artifacts yet</p>
                                        <p className="text-sm opacity-70">Visual concepts generated by the Art Director will appear here</p>
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 gap-4">
                                    <AnimatePresence>
                                        {artifacts.map((artifact) => (
                                            <motion.div
                                                key={artifact.id}
                                                initial={{ opacity: 0, scale: 0.9 }}
                                                animate={{ opacity: 1, scale: 1 }}
                                                transition={{ duration: 0.4 }}
                                                onClick={() => artifact.type === "image" && setSelectedImage(artifact)}
                                                className={`rounded-xl overflow-hidden shadow-sm border border-black/5 dark:border-white/5 glass-panel relative group ${artifact.type === "image" ? "cursor-pointer" : ""}`}
                                            >
                                                {artifact.type === "image" && (
                                                    <div className="w-full flex justify-center bg-black/5 dark:bg-black/20">
                                                        <img
                                                            src={artifact.content}
                                                            alt={artifact.prompt || "Concept"}
                                                            className="w-full h-auto max-h-48 object-contain transition-transform duration-500 group-hover:scale-105"
                                                        />
                                                    </div>
                                                )}
                                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-4">
                                                    <p className="text-xs text-white line-clamp-3 mb-2">
                                                        {artifact.prompt}
                                                    </p>
                                                    <div className="flex items-center justify-between mt-auto">
                                                        {artifact.type === "image" ? (
                                                            <span className="text-[10px] text-white/70">Click to expand</span>
                                                        ) : <div />}

                                                        {artifact.modelName && (
                                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/80 text-white backdrop-blur-md shadow-sm">
                                                                {artifact.modelName}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </motion.div>
                                        ))}
                                    </AnimatePresence>
                                </div>
                            )}
                        </motion.div>
                    ) : (
                        <motion.div
                            key="brief"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            transition={{ duration: 0.2 }}
                            className="h-full max-w-2xl mx-auto"
                        >
                            {!activeBrief ? (
                                <div className="flex h-full items-center justify-center">
                                    <div className="text-center text-zinc-500">
                                        <p className="mb-2">Brief is empty</p>
                                        <p className="text-sm opacity-70">Start the ideation phase to automatically build the brief.</p>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col h-full bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-black/5 dark:border-white/5 overflow-hidden">
                                    <div className="p-6 border-b border-black/5 dark:border-white/5 flex justify-between items-start bg-zinc-50/50 dark:bg-white/[0.02]">
                                        <div>
                                            <h3 className="font-semibold text-lg text-black dark:text-white">Creative Brief</h3>
                                            <p className="text-xs text-zinc-500 mt-1">이 브리프는 AI 팀 회의를 통해 실시간으로 업데이트됩니다.</p>
                                        </div>
                                        <button
                                            onClick={handleDownloadBrief}
                                            className="px-3 py-1.5 bg-black text-white dark:bg-white dark:text-black rounded-lg text-sm font-medium hover:scale-105 transition-transform flex items-center gap-2 shadow-md"
                                        >
                                            <Download size={14} />
                                            Export
                                        </button>
                                    </div>

                                    <div className="p-6 overflow-y-auto flex-1 space-y-6" ref={briefRef}>
                                        <BriefSection title="Goal / Objective" content={activeBrief.goal} />
                                        <BriefSection title="Target Audience" content={activeBrief.targetAudience} />
                                        <BriefSection title="Core Emotion" content={activeBrief.coreEmotion} />
                                        <BriefSection title="Key Message" content={activeBrief.keyMessage} />

                                        <BriefList title="Key Visuals" items={activeBrief.keyVisuals} />
                                        <BriefList title="Risk Factors (Guardrails)" items={activeBrief.riskFactors} isWarning />
                                    </div>
                                </div>
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Lightbox Modal */}
            <AnimatePresence>
                {selectedImage && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 md:p-12"
                        onClick={() => setSelectedImage(null)}
                    >
                        {/* Top Right Controls */}
                        <div className="absolute top-6 right-6 flex items-center gap-4 z-50">
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleDownload(selectedImage.content, selectedImage.prompt);
                                }}
                                className="p-3 bg-white/10 hover:bg-white/20 rounded-full text-white backdrop-blur-md transition-colors border border-white/10 shadow-lg"
                                title="Download Image"
                            >
                                <Download size={20} />
                            </button>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedImage(null);
                                }}
                                className="p-3 bg-white/10 hover:bg-white/20 rounded-full text-white backdrop-blur-md transition-colors border border-white/10 shadow-lg"
                                title="Close (ESC)"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Centered Large Image */}
                        <motion.img
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            transition={{ type: "spring", damping: 25, stiffness: 300 }}
                            src={selectedImage.content}
                            alt={selectedImage.prompt || "Expanded Concept"}
                            className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
                            onClick={(e) => e.stopPropagation()} // Prevent closing when clicking the image itself
                        />

                        {/* Prompt Caption at Bottom */}
                        {selectedImage.prompt && (
                            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 max-w-2xl w-full px-6 text-center pointer-events-none">
                                <motion.p
                                    initial={{ y: 10, opacity: 0 }}
                                    animate={{ y: 0, opacity: 1 }}
                                    transition={{ delay: 0.2 }}
                                    className="text-sm md:text-base text-white/90 bg-black/50 backdrop-blur-md p-4 rounded-xl border border-white/10 shadow-2xl inline-block"
                                >
                                    {selectedImage.prompt}
                                </motion.p>
                            </div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

// Subcomponents for the Brief
function BriefSection({ title, content }: { title: string; content?: string }) {
    return (
        <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--pdf-text-muted)" }}>{title}</h4>
            <div className="text-sm leading-relaxed" style={{ color: !content ? "var(--pdf-text-muted)" : "var(--pdf-text-primary)", fontStyle: !content ? 'italic' : 'normal' }}>
                {content || "Pending discussion..."}
            </div>
        </div>
    );
}

function BriefList({ title, items, isWarning = false }: { title: string; items?: string[]; isWarning?: boolean }) {
    if (!items || items.length === 0) {
        return <BriefSection title={title} content="" />;
    }

    return (
        <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: isWarning ? "var(--pdf-text-warning-light)" : "var(--pdf-text-muted)" }}>
                {title}
            </h4>
            <ul className="list-disc list-inside space-y-1">
                {items.map((item, idx) => (
                    <li key={idx} className="text-sm leading-relaxed" style={{ color: isWarning ? "var(--pdf-text-warning)" : "var(--pdf-text-primary)" }}>
                        {item}
                    </li>
                ))}
            </ul>
        </div>
    );
}
