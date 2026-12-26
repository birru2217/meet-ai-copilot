/**
 * Biruk Meet AI Copilot - Background Service v2.0 (Active 2026 Groq Models)
 */

// Model-oota Groq warra yeroo ammaa active ta'an tartiiban:
const ACTIVE_MODELS = [
    "openai/gpt-oss-20b",
    "openai/gpt-oss-120b",
    "qwen/qwen3.8-27b"
];

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "call_groq") {
        (async () => {
            let lastError = null;

            // Model-oota jiran keessaa isa hojjeteen battalatti deebisa
            for (const model of ACTIVE_MODELS) {
                try {
                    const payload = {
                        model: model,
                        messages: [
                            { role: "system", content: request.systemPrompt },
                            { role: "user", content: request.question }
                        ],
                        max_completion_tokens: 500, // Token ga'aa deebii qulqulluu baasuuf
                        temperature: 0.2
                    };

                    // gpt-oss fi qwen irratti saffisa fi reasoning optimize gochuuf
                    if (model.includes("gpt-oss")) {
                        payload.reasoning_effort = "low";
                    } else if (model.includes("qwen")) {
                        payload.reasoning_effort = "none";
                    }

                    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
                        method: "POST",
                        headers: {
                            "Authorization": `Bearer ${request.apiKey}`,
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify(payload)
                    });

                    const rawText = await response.text();
                    let data = null;
                    try {
                        data = rawText ? JSON.parse(rawText) : null;
                    } catch (parseErr) {
                        data = null;
                    }

                    if (!response.ok || !data) {
                        const errMsg = data?.error?.message || `HTTP ${response.status}`;
                        console.warn(`Model ${model} failed:`, errMsg);
                        lastError = errMsg;
                        continue;
                    }

                    if (data.choices?.[0]?.message?.content) {
                        const reply = data.choices[0].message.content.trim();
                        if (reply.length > 0) {
                            sendResponse({ success: true, text: reply });
                            return; // Milkaa'inaan deebiseera, xumurame!
                        }
                    }

                    if (data.error) {
                        console.warn(`Model ${model} failed:`, data.error.message);
                        lastError = data.error.message;
                    }
                } catch (e) {
                    console.warn(`Network error with ${model}:`, e.message);
                    lastError = e.message;
                }
            }

            // Yoo hunduu didee kufe
            sendResponse({ success: false, error: lastError || "Unable to reach active Groq models." });
        })();
        return true;
    }
});

// Toolbar icon click: toggle HUD in active Google Meet tab, or open Google Meet
chrome.action.onClicked.addListener((tab) => {
    if (tab?.id && tab?.url && tab.url.startsWith("https://meet.google.com/")) {
        chrome.tabs.sendMessage(tab.id, { action: "toggle_hud" }).catch(() => {});
    } else {
        chrome.tabs.create({ url: "https://meet.google.com/" });
    }
});