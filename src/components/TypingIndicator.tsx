"use client";

import { motion } from "framer-motion";
import { Sparkles, Paintbrush, Clapperboard, Image as ImageIcon } from "lucide-react";
import { PersonaType } from "./ChatMessage";

const icons = {
    strategist: Sparkles,
    art_director: Paintbrush,
    storyteller: Clapperboard,
    visualizer: ImageIcon,
    user: Sparkles, // Fallback, not typically used
};

const names = {
    strategist: "Strategist",
    art_director: "Art Director",
    storyteller: "Storyteller",
    visualizer: "Visualizer",
    user: "You",
};

export default function TypingIndicator({ role }: { role: PersonaType }) {
    const Icon = icons[role];

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="flex w-full flex-col items-start gap-1"
        >
            <div className="flex items-center gap-2">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <Icon className="h-3 w-3 animate-pulse" />
                </div>
                <span className="text-xs font-medium text-zinc-500">{names[role]} is typing...</span>
            </div>

            <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-zinc-100/80 dark:bg-zinc-800/80 px-4 py-3 glass-panel">
                <div className="flex gap-1 items-center h-4">
                    <motion.div
                        className="w-1.5 h-1.5 bg-zinc-400 rounded-full"
                        animate={{ y: [0, -3, 0] }}
                        transition={{ duration: 0.6, repeat: Infinity, delay: 0 }}
                    />
                    <motion.div
                        className="w-1.5 h-1.5 bg-zinc-400 rounded-full"
                        animate={{ y: [0, -3, 0] }}
                        transition={{ duration: 0.6, repeat: Infinity, delay: 0.2 }}
                    />
                    <motion.div
                        className="w-1.5 h-1.5 bg-zinc-400 rounded-full"
                        animate={{ y: [0, -3, 0] }}
                        transition={{ duration: 0.6, repeat: Infinity, delay: 0.4 }}
                    />
                </div>
            </div>
        </motion.div>
    );
}
