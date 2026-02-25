"use client";

import React, { createContext, useContext, useState, useRef, useEffect } from "react";
import { MessageProps, PersonaType } from "@/components/ChatMessage";
import { get, set, del } from "idb-keyval";

interface Artifact {
    id: string;
    type: "text" | "image";
    content: string; // text content or image URL
    prompt?: string;
    provider?: string;
    modelName?: string;
}

export interface CreativeBrief {
    goal: string;
    targetAudience: string;
    coreEmotion: string;
    keyMessage: string;
    keyVisuals: string[];
    riskFactors: string[];
}

export interface MeetingSession {
    version: "1.0";
    timestamp: number;
    messages: MessageProps[];
    artifacts: Artifact[];
    activeConcept: string | null;
    activeBrief: CreativeBrief | null;
}

interface MeetingRoomContextType {
    messages: MessageProps[];
    isTyping: boolean;
    typingPersona: PersonaType | null;
    artifacts: Artifact[];
    activeConcept: string | null;
    activeBrief: CreativeBrief | null;
    isHydrated: boolean;
    sendMessage: (text: string, imageUrl?: string) => Promise<void>;
    exportSession: () => void;
    importSession: (file: File) => Promise<void>;
    clearSession: () => Promise<void>;
}

const MeetingRoomContext = createContext<MeetingRoomContextType | undefined>(undefined);

export function MeetingRoomProvider({ children }: { children: React.ReactNode }) {
    const [messages, setMessages] = useState<MessageProps[]>([]);
    const [isTyping, setIsTyping] = useState(false);
    const [typingPersona, setTypingPersona] = useState<PersonaType | null>(null);
    const [artifacts, setArtifacts] = useState<Artifact[]>([]);
    const [activeConcept, setActiveConcept] = useState<string | null>(null);
    const [activeBrief, setActiveBrief] = useState<CreativeBrief | null>(null);
    const [isHydrated, setIsHydrated] = useState(false);

    const isSimulatingRef = useRef(false);

    // Hydrate state from IndexedDB on mount
    useEffect(() => {
        async function loadSession() {
            try {
                const session: MeetingSession | undefined = await get("creative_room_session");
                if (session && session.version === "1.0") {
                    setMessages(session.messages || []);
                    setArtifacts(session.artifacts || []);
                    setActiveConcept(session.activeConcept || null);
                    setActiveBrief(session.activeBrief || null);
                    console.log("Session restored from IndexedDB");
                }
            } catch (err) {
                console.error("Failed to load session from IndexedDB:", err);
            } finally {
                setIsHydrated(true);
            }
        }
        loadSession();
    }, []);

    // Auto-save state to IndexedDB on changes (only after hydration)
    useEffect(() => {
        if (!isHydrated) return;
        const session: MeetingSession = {
            version: "1.0",
            timestamp: Date.now(),
            messages,
            artifacts,
            activeConcept,
            activeBrief
        };
        set("creative_room_session", session).catch(err => console.error("Auto-save failed:", err));
    }, [messages, artifacts, activeConcept, activeBrief, isHydrated]);

    // Manual Export
    const exportSession = () => {
        const session: MeetingSession = {
            version: "1.0",
            timestamp: Date.now(),
            messages,
            artifacts,
            activeConcept,
            activeBrief
        };
        const blob = new Blob([JSON.stringify(session, null, 2)], { type: "application/json" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `creative_room_backup_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // Manual Import
    const importSession = async (file: File) => {
        try {
            const text = await file.text();
            const session: MeetingSession = JSON.parse(text);
            if (session.version !== "1.0") {
                alert("Unsupported session file version.");
                return;
            }
            if (!confirm("Are you sure you want to overwrite the current session?")) return;

            setMessages(session.messages || []);
            setArtifacts(session.artifacts || []);
            setActiveConcept(session.activeConcept || null);
            setActiveBrief(session.activeBrief || null);
        } catch (error) {
            console.error("Failed to import session:", error);
            alert("Invalid session file.");
        }
    };

    // Clear Session
    const clearSession = async () => {
        if (!confirm("Start a new meeting? Current unsaved progress will be cleared.")) return;

        try {
            await del("creative_room_session");
            setMessages([]);
            setArtifacts([]);
            setActiveConcept(null);
            setActiveBrief(null);
        } catch (e) {
            console.error("Failed to clear session", e);
        }
    };

    const triggerAILogic = async (currentMessages: MessageProps[]) => {
        if (isSimulatingRef.current) return;
        isSimulatingRef.current = true;
        setIsTyping(true);
        setTypingPersona("strategist");

        // UI에 표시될 때 CD의 승인 여부를 체크하기 위한 휴리스틱 (간단히 "좋아", "진행해" 등 감지)
        const lastUserMessage = currentMessages.length > 0 ? currentMessages[currentMessages.length - 1] : null;
        const _isApproved = lastUserMessage?.role === "user" && /(진행|시작|생성|좋아|동의|그래)/i.test(lastUserMessage.content);

        try {
            const chatRes = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ messages: currentMessages, cdApproved: _isApproved }),
            });

            if (!chatRes.ok) {
                const errorData = await chatRes.json().catch(() => ({}));
                throw new Error(errorData.error || "Chat api failed");
            }

            const data = await chatRes.json();

            if (!data || !data.payload) throw new Error("No payload returned from AI.");

            // 서버 측 Fallback (Flash 전환) 감지 알림
            if (data.meta && data.meta.failover) {
                setMessages((prev) => [
                    ...prev,
                    {
                        id: Date.now().toString() + "_failover",
                        role: "strategist",
                        content: `[시스템 알림: ${data.meta.alert?.message}]`,
                    }
                ]);
            }

            const payload = data.payload;

            // 1. 순서대로 발화자 스택 구성 (V7.0 Conversation Array)
            const sequenceResponse = payload.conversation || [];

            // 1.5 Update Active Brief
            if (payload.currentBrief) {
                setActiveBrief(payload.currentBrief as CreativeBrief);
            }

            // 2. 순차적으로 타이핑 애니메이션 및 메시지 출력
            for (let i = 0; i < sequenceResponse.length; i++) {
                const spk = sequenceResponse[i];
                // JSON enum ("artDirector")를 프론트엔드 아이콘 맵핑("art_director")으로 변환
                const uiRole = spk.role === "artDirector" ? "art_director" : spk.role;

                setTypingPersona(uiRole as PersonaType);
                setIsTyping(true);

                // 0.5s animation delay before showing message
                await new Promise((r) => setTimeout(r, 600));

                const newMessage: MessageProps = {
                    id: Date.now().toString() + i,
                    role: uiRole as PersonaType,
                    content: spk.message,
                };

                setMessages((prev) => [...prev, newMessage]);

                setIsTyping(false);
                setTypingPersona(null);

                // Wait 0.5s before next persona starts typing (if not the last one)
                if (i < sequenceResponse.length - 1) {
                    await new Promise((r) => setTimeout(r, 500));
                }
            }

            // 3. 비주얼라이저 개입 시 이미지 생성 로직
            if (payload.visualizerTrigger && payload.visualizerTrigger.isTriggered) {
                const vPrompt = payload.visualizerTrigger.prompt || "Visual Concept";
                const vRatio = payload.visualizerTrigger.aspectRatio || "16:9";
                generateArtifacts(vPrompt, vRatio);
            }

            isSimulatingRef.current = false;

        } catch (error: any) {
            console.error(error);
            setIsTyping(false);
            setTypingPersona(null);
            isSimulatingRef.current = false;

            // Error display
            setMessages((prev) => [
                ...prev,
                {
                    id: Date.now().toString(),
                    role: "strategist",
                    content: `시스템 장애 발생: ${error.message}`,
                }
            ]);
        }
    };

    const sendMessage = async (text: string, imageUrl?: string) => {
        const newMessage: MessageProps = {
            id: Date.now().toString(),
            role: "user",
            content: text,
            imageUrl,
        };
        const updatedMessages = [...messages, newMessage];
        setMessages(updatedMessages);

        // First UI response
        setIsTyping(true);
        setTypingPersona("strategist");

        await triggerAILogic(updatedMessages);
    };

    const generateArtifacts = async (prompt: string, aspectRatio?: string) => {
        try {
            setActiveConcept(prompt);
            const res = await fetch("/api/image", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ prompt, aspectRatio }),
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                if (errorData.error) {
                    setMessages((prev) => [
                        ...prev,
                        {
                            id: Date.now().toString() + "_err",
                            role: "strategist",
                            content: `[시스템 알림] ${errorData.error}`,
                        }
                    ]);
                }
                return;
            }

            const data = await res.json();
            if (data.images) {
                const newArtifacts = data.images.map((url: string, i: number) => ({
                    id: Date.now().toString() + i,
                    type: "image",
                    content: url,
                    prompt,
                    provider: data.provider || "google",
                    modelName: data.modelName,
                }));
                setArtifacts((prev) => [...newArtifacts, ...prev]);
            }
        } catch (e) {
            console.error("Image generation failed", e);
        }
    };

    return (
        <MeetingRoomContext.Provider
            value={{ messages, isTyping, typingPersona, artifacts, activeConcept, activeBrief, isHydrated, sendMessage, exportSession, importSession, clearSession }}
        >
            {children}
        </MeetingRoomContext.Provider>
    );
}

export const useMeetingRoom = () => {
    const context = useContext(MeetingRoomContext);
    if (!context) {
        throw new Error("useMeetingRoom must be used within a MeetingRoomProvider");
    }
    return context;
};
