"use client";

import { useState, useRef, useEffect } from "react";
import { useMeetingRoom } from "@/context/MeetingRoomContext";
import ChatMessage from "./ChatMessage";
import TypingIndicator from "./TypingIndicator";

export default function ChatPanel() {
    const { messages, isTyping, typingPersona, sendMessage, exportSession, importSession, clearSession } = useMeetingRoom();
    const [input, setInput] = useState("");
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const imageInputRef = useRef<HTMLInputElement>(null);
    const sessionInputRef = useRef<HTMLInputElement>(null);

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Ensure it's an image
        if (!file.type.startsWith('image/')) {
            alert("Please upload a valid image file.");
            return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
            setSelectedImage(reader.result as string);
        };
        reader.readAsDataURL(file);

        // Reset the input value so the same file can be selected again if removed
        if (imageInputRef.current) {
            imageInputRef.current.value = "";
        }
    };

    const handleRemoveImage = () => {
        setSelectedImage(null);
    };

    const handleSend = () => {
        if ((!input.trim() && !selectedImage) || isTyping) return;
        sendMessage(input, selectedImage || undefined);
        setInput("");
        setSelectedImage(null);
    };

    const handleSessionImport = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        importSession(file);
        if (sessionInputRef.current) {
            sessionInputRef.current.value = "";
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    // Auto-scroll to bottom when new messages arrive
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isTyping]);

    return (
        <div className="flex flex-col h-full w-full p-6">
            <div className="flex items-center justify-between border-b pb-4 border-black/5 dark:border-white/5">
                <div className="flex items-center gap-3">
                    <h2 className="text-xl font-semibold tracking-tight">The Meeting Room</h2>
                    <span className="text-xs font-medium text-zinc-500 bg-zinc-100 dark:bg-zinc-800 px-2 py-1 rounded-full">
                        4 Personas Active
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={clearSession}
                        className="px-3 py-1.5 text-xs font-medium bg-red-50 hover:bg-red-100 dark:bg-red-500/10 dark:hover:bg-red-500/20 text-red-600 dark:text-red-400 rounded-lg transition-colors border border-red-200 dark:border-red-500/20 mr-2"
                        title="Start New Meeting"
                    >
                        New
                    </button>
                    <input
                        type="file"
                        accept=".json"
                        className="hidden"
                        ref={sessionInputRef}
                        onChange={handleSessionImport}
                    />
                    <button
                        onClick={() => sessionInputRef.current?.click()}
                        className="px-3 py-1.5 text-xs font-medium bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 rounded-lg transition-colors border border-black/5 dark:border-white/5"
                        title="Load Session Backup"
                    >
                        Load
                    </button>
                    <button
                        onClick={exportSession}
                        className="px-3 py-1.5 text-xs font-medium bg-black hover:bg-black/80 text-white dark:bg-white dark:hover:bg-white/80 dark:text-black rounded-lg transition-colors shadow-sm"
                        title="Save Session to File"
                    >
                        Save
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto py-6 space-y-6 pr-2 scrollbar-thin scrollbar-thumb-zinc-200 dark:scrollbar-thumb-zinc-800">
                {messages.length === 0 ? (
                    <div className="flex flex-col gap-1 items-center justify-center text-sm text-zinc-500 h-full">
                        Start the meeting by sending a message.
                    </div>
                ) : (
                    messages.map((msg) => <ChatMessage key={msg.id} message={msg} />)
                )}

                {isTyping && typingPersona && <TypingIndicator role={typingPersona} />}
                <div ref={messagesEndRef} />
            </div>

            <div className="pt-4 border-t border-black/5 dark:border-white/5 mt-auto relative flex flex-col gap-2">
                {selectedImage && (
                    <div className="relative inline-block w-fit">
                        <img
                            src={selectedImage}
                            alt="Preview"
                            className="h-20 w-auto rounded-lg border border-black/10 dark:border-white/10 object-cover"
                        />
                        <button
                            onClick={handleRemoveImage}
                            className="absolute -top-2 -right-2 bg-black text-white dark:bg-white dark:text-black rounded-full w-5 h-5 flex items-center justify-center text-xs hover:scale-110 transition-transform"
                        >
                            ✕
                        </button>
                    </div>
                )}
                <div className="relative flex items-center">
                    <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        ref={imageInputRef}
                        onChange={handleImageChange}
                        disabled={isTyping}
                    />
                    <button
                        onClick={() => imageInputRef.current?.click()}
                        disabled={isTyping}
                        className="absolute left-3 text-zinc-400 hover:text-black dark:hover:text-white transition-colors disabled:opacity-50 z-10"
                        title="Attach visual reference"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" /></svg>
                    </button>
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        disabled={isTyping}
                        className="w-full bg-white/50 dark:bg-black/50 border border-black/10 dark:border-white/10 rounded-2xl py-3 pl-11 pr-20 resize-none outline-none focus:ring-2 focus:ring-black/5 dark:focus:ring-white/5 transition-all disabled:opacity-50"
                        placeholder={isTyping ? "AI is typing..." : "Ask your team or upload a visual..."}
                        rows={1}
                    />
                    <button
                        onClick={handleSend}
                        disabled={(!input.trim() && !selectedImage) || isTyping}
                        className="absolute right-4 bottom-2 bg-black text-white dark:bg-white dark:text-black rounded-full px-4 py-1.5 text-sm font-medium hover:opacity-80 transition-opacity disabled:opacity-50"
                    >
                        Send
                    </button>
                </div>
            </div>
        </div>
    );
}
