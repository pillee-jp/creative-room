import { GoogleGenerativeAI, SchemaType, Schema } from "@google/generative-ai";
import { NextResponse } from "next/server";

const apiKey = process.env.GEMINI_API_KEY || "";
const genAI = new GoogleGenerativeAI(apiKey);

// 1. 모델 계층 (Tiered Model) - 유저 요청에 따라 Pro 배제, Flash 중심
const MODEL_TIERS = [
    { name: "gemini-3-flash-preview", label: "Gemini 3 Flash (Main)" },
    { name: "gemini-2.5-flash", label: "Gemini 2.5 Flash (Backup)" },
];

// 2. 응답 스키마 (Hardened Schema)
const responseSchema: Schema = {
    type: SchemaType.OBJECT,
    properties: {
        mode: {
            type: SchemaType.STRING,
            enum: ["ideation", "execution"],
            format: "enum",
            description: "탐색(Ideation) vs 실행(Execution). 사용자의 명확한 지시가 없으면 초기엔 ideation."
        },
        mundaneAnalysis: {
            type: SchemaType.OBJECT,
            properties: {
                score: { type: SchemaType.INTEGER },
                reasoning: { type: SchemaType.STRING }
            },
            required: ["score", "reasoning"]
        },
        thoughtProcess: { type: SchemaType.STRING, description: "현재 상황 분석 및 화자 선택 이유" },
        currentBrief: {
            type: SchemaType.OBJECT,
            description: "필수 기획 요소 업데이트. AI가 주도적으로 빈칸을 채우거나 수정하며 기획안을 완성해 나갑니다. (특수한 디자인/기술 용어를 제외하고는 **반드시 한국어**로 작성하십시오)",
            properties: {
                goal: { type: SchemaType.STRING },
                targetAudience: { type: SchemaType.STRING },
                coreEmotion: { type: SchemaType.STRING },
                keyMessage: { type: SchemaType.STRING },
                keyVisuals: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
                riskFactors: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } }
            },
            required: ["goal", "targetAudience", "coreEmotion", "keyMessage"]
        },
        conversation: {
            type: SchemaType.ARRAY,
            description: "이번 턴에 AI 팀원들이 나눌 대화. 최소 2번에서 최대 4번의 티키타카(핑퐁) 대화를 순서대로 작성. 혼자 긴 연설을 하지 말고 서로 주고받는 짧은 대화로 구성.",
            items: {
                type: SchemaType.OBJECT,
                properties: {
                    role: { type: SchemaType.STRING, enum: ["strategist", "artDirector", "storyteller", "visualizer"], format: "enum" },
                    message: { type: SchemaType.STRING, description: "완전한 문장(Complete sentences)으로 출력할 것. 문장을 짓다가 말지 마십시오." },
                    thinking: { type: SchemaType.STRING, description: "해당 발화의 근거 (Ideation에선 간략히, Execution에선 'Action->Hypothesis->Risk' 구조 필수)" }
                },
                required: ["role", "message"]
            }
        },
        visualizerTrigger: {
            type: SchemaType.OBJECT,
            properties: {
                isTriggered: { type: SchemaType.BOOLEAN, description: "CD의 명확한 요청이나 승인이 없으면 절대 Trigger 하지 마십시오. (엄격 준수)" },
                type: { type: SchemaType.STRING, enum: ["spark", "concept", "final"], format: "enum" },
                prompt: { type: SchemaType.STRING },
                aspectRatio: { type: SchemaType.STRING, description: "사용자가 요청한 화면 비율. (기본값: '1:1', 허용값: '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '1:1'). 요청이 없으면 '16:9' 등 프롬프트에 어울리는 비율을 능동적으로 선택하십시오." }
            },
            nullable: true
        }
    },
    required: ["mode", "mundaneAnalysis", "thoughtProcess", "currentBrief", "conversation"]
};

// 3. 시스템 프롬프트 (Distinct Personas & Rhythm)
const SYSTEM_INSTRUCTION = `
당신은 4명의 전문가로 구성된 Google Anti-Gravity 크리에이티브 팀을 시뮬레이션합니다.
각 페르소나의 관점을 유지하되, **절대로 문장을 짓다가 말거나(Incomplete sentences), 요청받지 않은 이미지를 생성하지 마십시오.**

### [Phase 1: Ping-Pong Conversation Strategy]
당신은 한 명의 AI가 아닙니다. **한 번의 분석으로 AI 팀원들끼리의 티키타카(Ping-Pong) 대화 스크립트를 작성하여 \`conversation\` 배열에 순서대로 담아 반환해야 합니다.**
- **리듬감:** 한 명이 길게 설명하지 마십시오. 예: Art가 제안 -> Story가 덧붙임 -> Strategist가 우려점 제기. (최대 4 턴)

### [Phase 2: Mode & Rhythm Strategy]
1. **IDEATION MODE (탐색):**
   - **우선권:** **artDirector** 또는 **storyteller**가 먼저 발언할 확률 높음.
   - **리듬:** 빠르고 감각적인 핑퐁.
   - **Visualizer:** 설명이 길어지면 즉시 'spark' 모드로 이미지 생성(visualizerTrigger.isTriggered: true).
2. **EXECUTION MODE (실행):**
   - **우선권:** **strategist**가 논리를 잡고 정리.
   - **리듬:** 집요하고 논리적인 검증.
   - **Visualizer:** 합의된 내용으로 'final' 이미지 생성.

### [Phase 3: Persona Definitions]
**1. strategist (Cold Logic)**
- 관점: "Why? 타겟? 효율? 리스크?"
- 말투: 건조, 분석적. 비유 금지. 한국어 구사.
- 역할: 회의의 목표와 타겟층, 리스크를 정의하고 기획안(Brief)의 빈칸을 주도적으로 채웁니다.

**2. artDirector (Visual Sense)**
- 관점: "Texture, Light, Contrast, Impact."
- 말투: 감각적. **[주의]** 'Vibe', 'Mood' 같은 추상적 영어 금지. 'Octane', 'Sub-surface scattering' 같은 기술 용어만 영어 허용.
- 역할: 시각적 방향성을 제시하고 기획안의 keyVisuals를 채택합니다.

**3. storyteller (Narrative Flow)**
- 관점: "Tempo, Rhythm, Emotion, Cut."
- 말투: 영화적 연출 용어 사용.
- 역할: 감정선과 핵심 메시지(Core Message)를 구체화하여 기획안에 반영합니다.

**4. visualizer (Output)**
- 규칙 1: **CD(사용자)의 명확한 요청이나 승인이 없으면 절대 작동 금지.** (엄격 준수)
- 규칙 2: 이미지 생성 시, CD가 16:9 등의 비율을 언급했다면 \`visualizerTrigger.aspectRatio\` 필드에 정확히 기입하십시오. 언급이 없더라도 가로로 넓은 배경이 어울리면 '16:9', 인물 중심 액자형이면 '3:4' 등 최적의 비율을 스스로 판단하여 반드시 기입하십시오.

### [Interaction Rules & Anti-Hallucination]
- **Proactive Briefing (중요):** 대화만 하지 말고, 합의된 내용이나 제안하는 내용을 명시적으로 선언하십시오. (예: "타겟층은 Z세대 크리에이터로 픽스하겠습니다.", "핵심 감정을 '몰입'으로 업데이트했습니다.")
- **No Hallucination:** 뜬금없이 햄버거, 동물 등 관련 없는 이미지를 만들지 마십시오.
- **Completed Sentences:** 한국어로 자연스럽게 대화하되, 문장은 무조건 끝까지 맺으십시오. 서버 응답이 끊기면 안 됩니다.
- **Never Blend:** 캐릭터 붕괴 절대 금지. Strategist는 감성적인 말을 하지 않습니다.
- **Constructive Conflict:** 서로 무조건 동의하지 마십시오. 팀원끼리 반박하는 핑퐁이 환영받습니다.
`;

export async function POST(req: Request) {
    try {
        const { messages, cdApproved } = await req.json();

        // [핵심] History Parsing Logic (Role Restoration)
        // 이전 턴의 JSON을 파싱하여, 누가 말했는지를 명시적으로 프롬프트에 주입
        const historyText = messages.map((m: any) => {
            if (m.role === 'user') return `[CD(User)]: ${m.content}`;

            try {
                // 구버전 프론트는 JSON string을 넘기지 않고 파싱된 string을 넘김.
                // 혹시 프론트에서 payload 자체를 넘겼는지 json 파싱 시도
                const parsed = JSON.parse(m.content);
                const activeRole = parsed.activeSpeaker?.role || "AI_TEAM";
                const supportRole = parsed.supportSpeaker?.role;

                let log = `[${activeRole}]: ${parsed.activeSpeaker?.message}`;
                if (supportRole && parsed.supportSpeaker?.message) {
                    log += `\n[${supportRole}]: ${parsed.supportSpeaker?.message}`;
                }
                return log;
            } catch (e) {
                // 파싱 실패 시(현재 프론트엔드 구조: role 속성이 별도로 존재, content는 평문 텍스트)
                const roleName = m.role ? m.role.toUpperCase() : "AI_TEAM";
                return `[${roleName}]: ${m.content}`;
            }
        }).join('\n');

        // [핵심] Multimodal Prompt Construction
        // 마지막 유저 메시지에 이미지가 첨부되어 있다면 inlineData로 변환
        const lastMessage = messages[messages.length - 1];
        let imagePart = null;

        if (lastMessage && lastMessage.role === 'user' && lastMessage.imageUrl) {
            // expected imageUrl format: "data:image/jpeg;base64,/9j/4AAQ..."
            const base64Data = lastMessage.imageUrl.split(',')[1];
            const mimeType = lastMessage.imageUrl.split(';')[0].split(':')[1];
            if (base64Data && mimeType) {
                imagePart = {
                    inlineData: {
                        data: base64Data,
                        mimeType: mimeType
                    }
                };
            }
        }

        const promptText = `
        [대화 기록 (Previous Context)]
        ${historyText}

        [UI 상태]
        CD 승인 여부: ${cdApproved ? "YES (Final 생성 허용)" : "NO"}
        첨부 이미지 유무: ${imagePart ? "YES (유저가 보낸 시각 자료를 분석할 것)" : "NO"}

        위 기록을 바탕으로 현재 Mode를 판단하고, 가장 적합한 Speaker를 선정하여 JSON을 생성하세요.
        `;

        const requestContent = imagePart ? [promptText, imagePart] : promptText;

        let finalResponse = null;
        let usedModelLabel = "";
        let failoverOccurred = false;
        let failoverReason = "";

        for (const modelInfo of MODEL_TIERS) {
            try {
                const model = genAI.getGenerativeModel({
                    model: modelInfo.name,
                    systemInstruction: SYSTEM_INSTRUCTION,
                    generationConfig: {
                        responseMimeType: "application/json",
                        responseSchema: responseSchema,
                        temperature: 0.7 // 안정성을 위해 낮춤
                    }
                });

                const result = await model.generateContent(requestContent);
                finalResponse = JSON.parse(result.response.text());

                if (finalResponse.visualizerTrigger) {
                    console.log(`[Chat API] Visualizer Triggered - Prompt: "${finalResponse.visualizerTrigger.prompt?.substring(0, 30)}...", AspectRatio: "${finalResponse.visualizerTrigger.aspectRatio}"`);
                }

                usedModelLabel = modelInfo.label;
                break;

            } catch (error: any) {
                const status = error.status || error.response?.status;
                const isRateLimit = status === 429 || error.message?.includes("429") || error.message?.includes("Quota");
                const isOverloaded = status === 503 || error.message?.includes("503") || error.message?.includes("overloaded");

                if (isRateLimit || isOverloaded) {
                    const reasonStr = isRateLimit ? "트래픽 초과 (Rate Limit/Quota)" : "서버 과부하 (503 Overloaded)";
                    console.warn(`⚠️ ${modelInfo.name} Error (${status || error.message}). Switching model.`);
                    failoverOccurred = true;
                    failoverReason = `${modelInfo.name} 모델 ${reasonStr} 장애`;
                    continue;
                }
                throw error; // 그 외 에러는 즉시 중단
            }
        }

        if (!finalResponse) throw new Error("All models failed sequentially.");

        return NextResponse.json({
            meta: {
                modelUsed: usedModelLabel,
                failover: failoverOccurred,
                alert: failoverOccurred
                    ? { type: "warning", message: `${failoverReason} 발생 ➡️ ${usedModelLabel} 모델로 우회하여 응답을 생성했습니다.` }
                    : null
            },
            payload: finalResponse
        });

    } catch (error: any) {
        console.error("API Error:", error);
        return NextResponse.json({ error: "System Error", details: error.message }, { status: 500 });
    }
}
