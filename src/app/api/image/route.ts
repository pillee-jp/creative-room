import { NextResponse } from "next/server";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const prompt = body.prompt;
        const aspectRatio = body.aspectRatio || "1:1";

        console.log(`[Image API] Received request - Prompt: "${prompt.substring(0, 30)}...", AspectRatio: "${aspectRatio}"`);

        try {
            const fs = require('fs');
            fs.appendFileSync('image-api-log.txt', `[${new Date().toISOString()}] Received request - Prompt: "${prompt.substring(0, 30)}...", AspectRatio: "${aspectRatio}"\n`);
        } catch (e) {
            console.error("Failed to write log", e);
        }

        const apiKey = process.env.GEMINI_API_KEY || process.env.IMAGEN_API_KEY;
        const hfApiKey = process.env.HF_API_KEY;

        if (!apiKey && !hfApiKey) {
            return NextResponse.json({ error: "API 키가 설정되지 않았습니다." }, { status: 401 });
        }

        // 1. 모델 계층 (Tiered Model) - FLUX.1 (Schnell) 우선, Gemini 백업
        const IMAGE_MODELS = [
            { id: "black-forest-labs/FLUX.1-schnell", name: "🚀 FLUX.1 (Schnell)", type: "huggingface" },
            { id: "gemini-2.5-flash-image", name: "🍌 Nano Banana (Gemini 2.5 Flash)", type: "google" },
            { id: "gemini-3-pro-image-preview", name: "🍌 Nano Banana Pro (Gemini 3 Preview)", type: "google" }
        ];

        let imageUrls: string[] = [];
        let usedModelName = "";

        // Aspect Ratio 매핑 (FLUX.1은 명시적인 픽셀 규격이 필요함)
        let width = 1024;
        let height = 1024;

        switch (aspectRatio) {
            case "16:9":
                width = 1344; height = 768;
                break;
            case "9:16":
                width = 768; height = 1344;
                break;
            case "4:3":
                width = 1152; height = 864;
                break;
            case "3:4":
                width = 864; height = 1152;
                break;
            case "3:2":
                width = 1216; height = 832;
                break;
            case "2:3":
                width = 832; height = 1216;
                break;
            case "1:1":
            default:
                width = 1024; height = 1024;
                break;
        }

        // Gemini Image models do not automatically enhance prompts the same way as Imagen 4 parameterization,
        // so we explicitly instruct the text description. For FLUX, it also helps structure.
        const enhancedPrompt = `High quality 3D render, Octane style, detailed texture. ${prompt}`;

        // 순차적으로 모델을 시도하는 Fallback 루프
        for (const model of IMAGE_MODELS) {
            try {
                if (model.type === "huggingface") {
                    if (!hfApiKey) {
                        console.warn("[Image Failover] HF_API_KEY is missing, skipping Hugging Face model.");
                        continue;
                    }

                    console.log(`[Image Failover] Trying ${model.id} via Hugging Face REST Router...`);

                    const hfRouterUrl = `https://router.huggingface.co/hf-inference/models/${model.id}`;
                    const response = await fetch(hfRouterUrl, {
                        method: "POST",
                        headers: {
                            "Authorization": `Bearer ${hfApiKey}`,
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            inputs: enhancedPrompt,
                            parameters: {
                                width: width,
                                height: height
                            }
                        })
                    });

                    if (!response.ok) {
                        console.warn(`[Image Failover] HF Router failed: ${response.status} ${await response.text()}`);
                        continue;
                    }

                    const arrayBuffer = await response.arrayBuffer();
                    const buffer = Buffer.from(arrayBuffer);
                    const base64Data = buffer.toString("base64");
                    const mimeType = response.headers.get("content-type") || "image/jpeg";

                    imageUrls.push(`data:${mimeType};base64,${base64Data}`);

                } else if (model.type === "google") {
                    if (!apiKey) {
                        console.warn("[Image Failover] GEMINI_API_KEY is missing, skipping Google model.");
                        continue;
                    }

                    console.log(`[Image Failover] Trying ${model.id} via Google Gemini...`);
                    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model.id}:generateContent?key=${apiKey}`;

                    const response = await fetch(endpoint, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            contents: [
                                {
                                    role: "user",
                                    parts: [
                                        { text: enhancedPrompt }
                                    ]
                                }
                            ]
                        })
                    });

                    if (!response.ok) {
                        const errData = await response.json().catch(() => ({}));
                        const realError = errData?.error?.message || response.statusText;
                        console.warn(`[Image Failover] ${model.id} failed: ${realError}`);
                        continue; // 다음 모델로 넘어감
                    }

                    const data = await response.json();

                    // Parsing the generateContent payload for Gemini 2.5/3
                    if (data.candidates && data.candidates.length > 0) {
                        const firstCandidate = data.candidates[0];
                        if (firstCandidate.content && firstCandidate.content.parts) {
                            firstCandidate.content.parts.forEach((part: any) => {
                                if (part.inlineData && part.inlineData.data) {
                                    imageUrls.push(`data:${part.inlineData.mimeType};base64,${part.inlineData.data}`);
                                }
                            });
                        }
                    }
                }

                if (imageUrls.length > 0) {
                    usedModelName = model.name;
                    break; // 이미지 생성 성공 시 루프 탈출
                } else {
                    console.warn(`[Image Failover] ${model.id} returned empty image data.`);
                }

            } catch (fallbackError) {
                console.warn(`[Image Failover] Exception with ${model.id}:`, fallbackError);
            }
        }

        if (imageUrls.length === 0) {
            return NextResponse.json({ error: "이미지 생성 실패: 모든 백업 모델이 이미지를 반환하지 못했습니다." }, { status: 500 });
        }

        return NextResponse.json({
            images: imageUrls,
            provider: usedModelName.includes("FLUX") ? "huggingface" : "google",
            modelName: usedModelName
        });

    } catch (error: any) {
        console.error("Image API Error:", error.message || error);
        return NextResponse.json({ error: "이미지 생성 엔진 오류. API 키 또는 네트워크 상태를 확인하세요." }, { status: 500 });
    }
}
