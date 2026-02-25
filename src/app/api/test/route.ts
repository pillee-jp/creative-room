import { NextResponse } from "next/server";

export async function GET(req: Request) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "No API Key" });

    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=' + apiKey, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            instances: [
                { prompt: "A vast cyberpunk city, hyper realistic." }
            ],
            parameters: {
                sampleCount: 1,
                aspectRatio: "16:9"
            }
        })
    });
    const data = await res.json();
    return NextResponse.json(data);
}
