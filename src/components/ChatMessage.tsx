"use client";

import { motion } from "framer-motion";
import { User, Sparkles, Paintbrush, Clapperboard, Image as ImageIcon } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export type PersonaType = "user" | "strategist" | "art_director" | "storyteller" | "visualizer";

export interface MessageProps {
    id: string;
    role: PersonaType;
    content: string;
    imageUrl?: string;
}

const personaConfig = {
    user: {
        name: "You",
        icon: User,
        color: "bg-black text-white dark:bg-white dark:text-black",
        align: "end",
    },
    strategist: {
        name: "Strategist",
        icon: Sparkles,
        color: "bg-blue-50 text-blue-900 dark:bg-blue-900/30 dark:text-blue-100",
        align: "start",
    },
    art_director: {
        name: "Art Director",
        icon: Paintbrush,
        color: "bg-fuchsia-50 text-fuchsia-900 dark:bg-fuchsia-900/30 dark:text-fuchsia-100",
        align: "start",
    },
    storyteller: {
        name: "Storyteller",
        icon: Clapperboard,
        color: "bg-amber-50 text-amber-900 dark:bg-amber-900/30 dark:text-amber-100",
        align: "start",
    },
    visualizer: {
        name: "Visualizer",
        icon: ImageIcon,
        color: "bg-emerald-50 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-100",
        align: "start",
    },
};

export default function ChatMessage({ message }: { message: MessageProps }) {
    const isUser = message.role === "user";
    const config = personaConfig[message.role];
    const Icon = config.icon;

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
                "flex w-full flex-col gap-1",
                isUser ? "items-end" : "items-start"
            )}
        >
            <div className={cn("flex items-center gap-2", isUser && "flex-row-reverse")}>
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <Icon className="h-3 w-3" />
                </div>
                <span className="text-xs font-medium text-zinc-500">{config.name}</span>
            </div>

            <div
                className={cn(
                    "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                    isUser
                        ? "bg-foreground text-background rounded-tr-sm"
                        : "bg-zinc-100/80 dark:bg-zinc-800/80 rounded-tl-sm glass-panel"
                )}
            >
                {message.imageUrl && (
                    <div className="mb-3">
                        <img
                            src={message.imageUrl}
                            alt="Attached visual"
                            className="rounded-lg object-contain max-h-64 max-w-full border border-black/10 dark:border-white/10"
                        />
                    </div>
                )}
                <div className="whitespace-pre-wrap">{message.content}</div>
            </div>
        </motion.div>
    );
}
