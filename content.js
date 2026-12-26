/**
 * Meet AI Copilot v2.0 (Start/Stop Control, Refresh & Minimize to App Icon)
 */

const FALLBACK_API_KEY = "";

const DEFAULT_CONFIG = {
    apiKey: FALLBACK_API_KEY,
    userName: "Candidate",
    targetRole: "Software Engineer",
    userBio: `Education / Experience: [Your degree, years of experience, or current role]
Core Skills: [e.g., JavaScript, TypeScript, Python, Java, SQL, REST APIs, Cloud]
Key Projects & Impact:
- [Project Name]: [Brief 1-line description of what you built and its measurable result]
- [Project Name]: [Key technologies used and problem solved]`,
    responseStyle: "short",
    answerTone: "simple",
    silenceDelay: 1300,
    boxOpacity: 0.70,
    fontSize: "15",
    hideMeetCaptions: true,
    ignoreSelfVoice: false // Keep false by default so mic/speaker testing works smoothly with Echo Shield!
};

let userConfig = { ...DEFAULT_CONFIG };
let isRunning = false; // Starts idle; clicking "▶ Start" begins listening and flips to "⏹ Stop"
let isSettingsOpen = false;

let currentQuestionText = "";
let lastDetectedSpeech = "";
let lastSpokenSelfText = "";
let silenceTimer = null;
let currentQuestionBubble = null;

let activeAiWords = [];
let activeWordElements = [];
let recentAiWordSet = new Set();
let currentMarkIndex = 0;

// Toolbar & System Filters
const TOOLBAR_WORDS = new Set([
    "language", "english", "format_size", "font size", "circle",
    "font color", "settings", "open caption settings", "arrow_drop_down",
    "close", "more_vert", "live captions", "captions"
]);

const SYSTEM_ALERTS = [
    "your camera is", "your microphone is", "you have joined",
    "your hand is", "there is one other person", "call ended", "meeting ready"
];

const FILLER_WORDS = new Set([
    "ok", "okay", "aha", "ahaa", "ahh", "ah", "uh", "um", "hmm", "hm",
    "mhm", "mmhmm", "yeah", "yes", "yep", "yup", "right", "alright",
    "sure", "great", "good", "nice", "cool", "haha", "hahaha", "oh",
    "wow", "see", "got", "it", "i", "makes", "sense", "uh-huh", "mm-hmm",
    "thank", "thanks", "you", "bro", "sir", "fine", "true", "exactly"
]);

// Jechoota marii gidduutti dubbataman (Gaaffii hin taane -> AI hin waamu!)
const NON_QUESTION_NUDGES = [
    "keep going", "go ahead", "please go ahead", "you can continue",
    "continue please", "hold on", "wait a second", "one second",
    "one moment", "just a minute", "let me see", "can you hear me",
    "i can hear you", "im hearing you", "i'm hearing you"
];

// Jechoota yoo dhuma irratti argaman himichi akka HIN XUMURAMIN agarsiisan
const INCOMPLETE_END_WORDS = new Set([
    "and", "or", "but", "so", "because", "if", "when", "while", "as", "than",
    "for", "to", "of", "in", "on", "at", "by", "with", "about", "from", "into",
    "the", "a", "an", "my", "your", "our", "their", "this", "that", "these", "those",
    "which", "who", "whom", "whose", "where", "how", "what", "why",
    "more", "very", "really", "actually", "basically", "like", "such", "some",
    "advanced", "next", "new", "other", "different", "various", "several",
    "is", "are", "was", "were", "have", "has", "had", "can", "could", "will", "would", "should"
]);

function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
}

function isPureFiller(text) {
    const cleaned = text.toLowerCase().replace(/[^a-z'\s-]/g, '').trim();
    if (!cleaned) return true;

    const words = cleaned.replace(/'/g, '').split(/\s+/);

    // Check conversational nudges like "Yes. So, keep going."
    if (words.length <= 7 && NON_QUESTION_NUDGES.some(nudge => cleaned.includes(nudge))) {
        return true;
    }

    const meaningful = words.filter(w => !FILLER_WORDS.has(w));
    if (meaningful.length === 0) return true;
    if (words.length <= 2 && !text.includes('?') && meaningful.length <= 1) return true;
    return false;
}

// SMART SENTENCE COMPLETENESS ANALYZER (Muddama 100% Dhowwa!)
function calculateSmartWaitDelay(speech, userBaseDelay) {
    const trimmed = speech.trim();
    const cleanedWords = trimmed.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim().split(/\s+/).filter(Boolean);
    const lastWord = cleanedWords[cleanedWords.length - 1] || "";
    const base = Math.max(800, Number(userBaseDelay) || 1300);

    // 1. Hima Xumuramuu Dide (Dangling word ykn mallattoo xumuraa hin qabne ykn jecha gabaabaa < 4)
    const hasTerminalPunctuation = /[.!?]$/.test(trimmed);
    const endsWithIncompleteWord = INCOMPLETE_END_WORDS.has(lastWord);

    if (!hasTerminalPunctuation || endsWithIncompleteWord || cleanedWords.length < 4) {
        return base + 1800;
    }

    // 2. Gaaffii Qulqulluu Xumurame ('?' qaba, jechoota 5+ qaba, jecha rarra'aa hin qabu)
    if (trimmed.endsWith('?') && cleanedWords.length >= 5) {
        return base;
    }

    // 3. Hima Idilee Xumurame ('.' ykn '!' qaba, jechoota 4+ qaba)
    return base + 700;
}

// SMART ECHO SHIELD: Detects if Biruk is reading the AI's suggested answer aloud
function isReadingAiAnswer(speech, isSelf) {
    if (recentAiWordSet.size === 0) return false;
    const cleaned = speech.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
    if (!cleaned) return false;

    const words = cleaned.split(/\s+/).filter(w => w.length >= 3);
    if (words.length === 0) return false;

    let matches = 0;
    for (const w of words) {
        if (recentAiWordSet.has(w)) matches++;
    }
    const ratio = matches / words.length;

    if (isSelf) {
        return (matches >= 2 && ratio >= 0.30) || matches >= 3;
    } else {
        return (matches >= 5 && ratio >= 0.65);
    }
}

function buildSystemPrompt() {
    let lengthRule = "KEEP IT ULTRA-SHORT: Maximum 2 short, powerful sentences (25-40 words total) so it can be read in 6 seconds.";
    if (userConfig.responseStyle === "medium") {
        lengthRule = "Keep it concise and well-structured: 3 to 4 clear, impactful sentences.";
    } else if (userConfig.responseStyle === "bullets") {
        lengthRule = "Provide 1 short opening sentence followed by 2 ultra-short clear sentences.";
    }

    let toneRule = "Use simple, clear, everyday English words that are very easy to pronounce and read out loud naturally.";
    if (userConfig.answerTone === "professional") {
        toneRule = "Use clear, confident professional and technical terminology.";
    } else if (userConfig.answerTone === "executive") {
        toneRule = "Use senior-level architectural leadership phrasing focusing on impact and scalability.";
    }

    return `
You are ${userConfig.userName}, interviewing for the role of: ${userConfig.targetRole}.
Here is your verified background, skills, and projects:
${userConfig.userBio}

CRITICAL INSTRUCTIONS:
- Answer directly in confident, natural first-person English ('I built...', 'In my experience...').
- NEVER say 'I am an AI' or mention being a bot. You are ${userConfig.userName}.
- ${lengthRule}
- ${toneRule}
- Connect technical questions briefly to your real projects/experience listed above whenever relevant.
`.trim();
}

// 1. Load & Apply Settings
function loadSettings(callback) {
    if (chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(["copilot_config"], (res) => {
            if (res && res.copilot_config) {
                userConfig = { ...DEFAULT_CONFIG, ...res.copilot_config };
            }
            if (callback) callback();
        });
    } else {
        if (callback) callback();
    }
}

function saveSettingsToStorage(newConfig, callback) {
    userConfig = { ...userConfig, ...newConfig };
    applyVisualPreferences();
    if (chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ copilot_config: userConfig }, () => {
            if (callback) callback();
        });
    } else {
        if (callback) callback();
    }
}

function applyVisualPreferences() {
    const hud = document.getElementById('biruk-teleprompter');
    const chatBox = document.getElementById('copilot-chat-container');

    if (hud) {
        hud.style.background = `rgba(10, 15, 26, ${userConfig.boxOpacity})`;
    }
    if (chatBox) {
        chatBox.style.fontSize = `${userConfig.fontSize}px`;
    }
    if (userConfig.hideMeetCaptions) {
        document.body.classList.add('copilot-hide-cc');
    } else {
        document.body.classList.remove('copilot-hide-cc');
    }
}

// 2. Inject Main HUD & Minimized Floating App Icon
function injectTeleprompter() {
    if (document.getElementById('biruk-teleprompter')) return;

    const iconUrl = (typeof chrome !== "undefined" && chrome.runtime?.getURL)
        ? chrome.runtime.getURL("icons/icon48.png")
        : "";
    const brandIconHtml = iconUrl
        ? `<img src="${iconUrl}" class="copilot-brand-icon" alt="" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline';"><span class="copilot-brand-fallback" style="display:none;">⚡</span>`
        : `<span class="copilot-brand-fallback">⚡</span>`;

    // A. Floating App Icon (Appears at Top-Right when Box is minimized/closed)
    const miniIcon = document.createElement('div');
    miniIcon.id = 'biruk-minimized-icon';
    miniIcon.title = 'Click to open MeetAI Copilot';
    miniIcon.innerHTML = `${brandIconHtml}<span id="mini-status-dot">⚡</span> <span>MeetAI Copilot</span>`;
    document.body.appendChild(miniIcon);

    // B. Main Teleprompter Box
    const hud = document.createElement('div');
    hud.id = 'biruk-teleprompter';
    hud.innerHTML = `
        <!-- HEADER BAR -->
        <div class="copilot-header">
            <div style="display:flex; align-items:center; gap:8px; min-width:0;">
                <span class="copilot-title">${brandIconHtml}<span>MEETAI COPILOT</span></span>
                <span id="cc-indicator">Checking CC...</span>
            </div>
            <div class="copilot-controls">
                <button class="control-btn btn-start-idle" id="btn-start-stop" title="Start / Stop AI Listening">▶ Start</button>
                <button class="control-btn btn-refresh-icon" id="btn-refresh" title="Refresh & Clear Chat">🔄</button>
                <button class="control-btn btn-settings-gear" id="btn-open-settings" title="Settings & Help">⚙️</button>
                <button class="control-btn btn-minimize-hud" id="btn-minimize-hud" title="Minimize to Top-Right Icon">✖</button>
            </div>
        </div>

        <!-- VIEW 1: LIVE CHAT TELEPROMPTER -->
        <div id="copilot-chat-container">
            <div class="chat-bubble system-msg" id="welcome-status-msg">
                ● Ready. Click <b>▶ Start</b> to begin listening, or <b>⚙️</b> to edit profile.
            </div>
        </div>

        <!-- VIEW 2: SETTINGS & HELP PANEL -->
        <div id="copilot-settings-panel" style="display:none;">
            <div class="settings-tabs">
                <button type="button" class="settings-tab-btn active" data-tab="setup">📝 Profile & API</button>
                <button type="button" class="settings-tab-btn" data-tab="prefs">🎨 Preferences</button>
                <button type="button" class="settings-tab-btn" data-tab="help">❓ Help</button>
            </div>

            <!-- TAB 1: PROFILE & API -->
            <div class="settings-body" id="tab-setup">
                <div class="form-row">
                    <div class="form-group" style="flex:1;">
                        <label>Your Full Name</label>
                        <input type="text" id="cfg-name" class="cfg-input" placeholder="e.g. Biruk Tadesse">
                    </div>
                    <div class="form-group" style="flex:1;">
                        <label>Target Job Role</label>
                        <input type="text" id="cfg-role" class="cfg-input" placeholder="e.g. Software Engineer">
                    </div>
                </div>

                <div class="form-group">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <label>Groq API Key (Stored locally on your browser)</label>
                        <a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer" class="get-key-link">Get Free API Key ↗</a>
                    </div>
                    <div style="display:flex; gap:6px;">
                        <input type="password" id="cfg-apikey" class="cfg-input" placeholder="Paste your gsk_... key here">
                        <button type="button" id="btn-toggle-key-vis" class="control-btn" title="Show/Hide Key">👁</button>
                    </div>
                </div>

                <div class="form-group">
                    <label>Your Background, Skills & Projects (AI uses this to answer)</label>
                    <textarea id="cfg-bio" class="cfg-textarea" rows="4" placeholder="Write your education, skills, work experience, and key projects..."></textarea>
                </div>
            </div>

            <!-- TAB 2: PREFERENCES & APPEARANCE -->
            <div class="settings-body" id="tab-prefs" style="display:none;">
                <div class="form-row">
                    <div class="form-group" style="flex:1;">
                        <label>Answer Length</label>
                        <select id="cfg-style" class="cfg-select">
                            <option value="short">Ultra-Short (2 sentences)</option>
                            <option value="medium">Standard (3-4 sentences)</option>
                            <option value="bullets">1 Sentence + 2 Points</option>
                        </select>
                    </div>
                    <div class="form-group" style="flex:1;">
                        <label>English Style / Tone</label>
                        <select id="cfg-tone" class="cfg-select">
                            <option value="simple">Simple & Easy Spoken English</option>
                            <option value="professional">Professional & Technical</option>
                            <option value="executive">Senior / Leadership</option>
                        </select>
                    </div>
                </div>

                <div class="form-row">
                    <div class="form-group" style="flex:1;">
                        <label>Trigger Speed (Wait time after speech)</label>
                        <select id="cfg-delay" class="cfg-select">
                            <option value="900">Fast (0.9s pause)</option>
                            <option value="1300">Balanced (1.3s pause)</option>
                            <option value="2000">Patient (2.0s pause)</option>
                        </select>
                    </div>
                    <div class="form-group" style="flex:1;">
                        <label>Answer Text Size</label>
                        <select id="cfg-fontsize" class="cfg-select">
                            <option value="13">Small (13px)</option>
                            <option value="15">Normal (15px)</option>
                            <option value="17">Large (17px)</option>
                            <option value="19">Extra Large (19px)</option>
                        </select>
                    </div>
                </div>

                <div class="form-group">
                    <div style="display:flex; justify-content:space-between;">
                        <label>Mirror Box Darkness (Transparency)</label>
                        <span id="opacity-val" style="font-size:0.75rem; color:#00FF7F; font-weight:700;">70%</span>
                    </div>
                    <input type="range" id="cfg-opacity" class="cfg-range" min="0.15" max="0.95" step="0.05">
                </div>

                <label class="cfg-checkbox-row">
                    <input type="checkbox" id="cfg-hide-cc">
                    <span>Hide Google Meet's bottom subtitles (Show ONLY in this box)</span>
                </label>

                <label class="cfg-checkbox-row">
                    <input type="checkbox" id="cfg-ignore-self">
                    <span>Ignore "You" completely (Use only when wearing headphones)</span>
                </label>
            </div>

            <!-- TAB 3: HELP & USER GUIDE -->
            <div class="settings-body" id="tab-help" style="display:none;">
                <div class="help-card">
                    <h4>1. 🔑 How to Get a Free Groq API Key</h4>
                    <p>Open <b>Profile & API</b>, click <b>"Get Free API Key ↗"</b>, sign in at <code>console.groq.com</code>, create a key starting with <code>gsk_...</code>, paste it, and click Save.</p>
                </div>
                <div class="help-card">
                    <h4>2. ▶ Start & ⏹ Stop</h4>
                    <p>Click <b>▶ Start</b> to start listening and automatically enable Google Meet Captions. Click <b>⏹ Stop</b> anytime to pause listening.</p>
                </div>
                <div class="help-card">
                    <h4>3. ✨ Live Karaoke Word Marking</h4>
                    <p>When reading the green suggested answer out loud, words automatically highlight in <span style="color:#FFD700;">Gold</span> as you speak them. Reading your answer won't trigger extra questions!</p>
                </div>
                <div class="help-card">
                    <h4>4. 🔄 Refresh & ✖ Minimize</h4>
                    <p>Click <b>🔄</b> to clear chat and reset listening. Click <b>✖</b> to shrink the box into a floating icon at the top-right; click the icon anytime to reopen.</p>
                </div>
                <div class="help-credit-card">
                    Built by <b>Biruk Tadesse</b> • MeetAI Copilot v2.0
                </div>
            </div>

            <!-- SHARED SETTINGS FOOTER -->
            <div class="settings-footer" id="settings-footer-actions">
                <button type="button" id="btn-save-settings" class="cfg-btn-save">💾 Save & Apply</button>
                <button type="button" id="btn-reset-settings" class="cfg-btn-reset" title="Restore Default Template">🔄 Reset</button>
                <button type="button" id="btn-close-settings" class="cfg-btn-cancel">✖ Back</button>
            </div>
        </div>
    `;

    document.body.appendChild(hud);
    applyVisualPreferences();
    makeHeaderDraggable(hud);
    setupControlsEvents();
    checkInitialKeyPrompt();
}

function checkInitialKeyPrompt() {
    const msg = document.getElementById('welcome-status-msg');
    if (!msg) return;
    if (!userConfig.apiKey) {
        msg.innerHTML = `⚠️ <b>Setup Required:</b> Click <b>⚙️</b> (top-right) to add your Groq API Key & Profile!`;
        msg.style.color = "#FFD700";
        msg.style.border = "1px solid rgba(255,215,0,0.4)";
    } else if (isRunning) {
        msg.innerHTML = `🟢 <b>Listening (${escapeHtml(userConfig.userName)})...</b> Waiting for question.`;
        msg.style.color = "#00FF7F";
        msg.style.border = "none";
    } else {
        msg.innerHTML = `● Ready (<b>${escapeHtml(userConfig.userName)}</b>). Press <b>Enter</b> or click <b>▶ Start</b> to begin!`;
        msg.style.color = "#cbd5e1";
        msg.style.border = "none";
    }
}

function setupControlsEvents() {
    const hud = document.getElementById('biruk-teleprompter');
    const miniIcon = document.getElementById('biruk-minimized-icon');
    const miniDot = document.getElementById('mini-status-dot');
    const chatBox = document.getElementById('copilot-chat-container');
    const settingsPanel = document.getElementById('copilot-settings-panel');
    const gearBtn = document.getElementById('btn-open-settings');
    const startStopBtn = document.getElementById('btn-start-stop');
    const refreshBtn = document.getElementById('btn-refresh');
    const minimizeBtn = document.getElementById('btn-minimize-hud');
    const opacityInput = document.getElementById('cfg-opacity');
    const opacityLabel = document.getElementById('opacity-val');

    // Prevent Google Meet shortcuts while typing inside Settings
    ['keydown', 'keyup', 'keypress'].forEach(evtType => {
        settingsPanel.addEventListener(evtType, (e) => e.stopPropagation());
    });

    // 1. MINIMIZE TO TOP-RIGHT FLOATING APP ICON (✖)
    minimizeBtn.addEventListener('click', () => {
        hud.style.display = "none";
        miniIcon.style.display = "flex";
    });

    // REOPEN BOX WHEN CLICKING FLOATING APP ICON
    miniIcon.addEventListener('click', () => {
        miniIcon.style.display = "none";
        hud.style.display = "flex";
    });

    // Helper: Google Meet Captions yoo cufaa ta'e qofa bana (Ofumaan hin cufu!)
    function ensureCaptionsOn() {
        const ccAlreadyOn = document.querySelector(
            'button[aria-label*="Turn off captions" i], button[aria-label*="Disable captions" i], button[aria-label*="captions" i][aria-pressed="true"]'
        );
        if (!ccAlreadyOn) {
            const ccOffTarget = document.querySelector(
                'button[aria-label*="Turn on captions" i], button[aria-label*="Enable captions" i], button[aria-label*="captions" i][aria-pressed="false"]'
            );
            if (ccOffTarget) {
                ccOffTarget.click();
            } else {
                // Fallback: Meet shortcut 'c' keessaan bana
                document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', code: 'KeyC', keyCode: 67, which: 67, bubbles: true }));
            }
        }
    }

    // ⌨️ ENTER KEY SHORTCUT: Yeroo Enter tuqamu CC banee AI qopheessa!
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        if (isSettingsOpen) return;

        // Yoo Settings ykn Chat keessa barreeffamaa jiraate hin jeequ
        const activeTag = document.activeElement ? document.activeElement.tagName : '';
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag) || document.activeElement?.isContentEditable) {
            return;
        }

        e.preventDefault();
        e.stopPropagation();

        ensureCaptionsOn();
        if (!isRunning) {
            startStopBtn.click();
        }
    }, true);

    // 2. START / STOP TOGGLE BUTTON
    startStopBtn.addEventListener('click', () => {
        isRunning = !isRunning;

        if (isRunning) {
            startStopBtn.innerText = "⏹ Stop";
            startStopBtn.classList.remove('btn-start-idle');
            startStopBtn.classList.add('btn-stop-active');
            miniIcon.classList.add('is-running');
            if (miniDot) miniDot.innerText = "🔴";

            ensureCaptionsOn();

            const currentCap = extractActiveCaption();
            lastDetectedSpeech = currentCap ? currentCap.speech : "";
            lastSpokenSelfText = lastDetectedSpeech;
        } else {
            startStopBtn.innerText = "▶ Start";
            startStopBtn.classList.remove('btn-stop-active');
            startStopBtn.classList.add('btn-start-idle');
            miniIcon.classList.remove('is-running');
            if (miniDot) miniDot.innerText = "⚡";
            clearTimeout(silenceTimer);
        }
        checkInitialKeyPrompt();
    });

    // 3. REFRESH & RESET CHAT BUTTON (🔄)
    refreshBtn.addEventListener('click', () => {
        refreshBtn.classList.add('spinning');
        setTimeout(() => refreshBtn.classList.remove('spinning'), 500);

        clearTimeout(silenceTimer);
        currentQuestionBubble = null;
        currentQuestionText = "";
        activeAiWords = [];
        activeWordElements = [];
        recentAiWordSet.clear();
        currentMarkIndex = 0;

        // Snapshot current Meet caption so old stale text isn't re-triggered
        const currentCap = extractActiveCaption();
        lastDetectedSpeech = currentCap ? currentCap.speech : "";
        lastSpokenSelfText = lastDetectedSpeech;

        const statusLabel = isRunning 
            ? `🔄 Refreshed & Listening... Ready for next question.` 
            : `🔄 Refreshed. Click <b>▶ Start</b> to begin listening.`;
        chatBox.innerHTML = `<div class="chat-bubble system-msg" id="welcome-status-msg">${statusLabel}</div>`;
        checkCaptionsStatus();
    });

    // 4. SETTINGS PANEL EVENTS
    opacityInput.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        opacityLabel.innerText = `${Math.round(val * 100)}%`;
        hud.style.background = `rgba(10, 15, 26, ${val})`;
    });

    function toggleSettings(forceState) {
        isSettingsOpen = (typeof forceState === 'boolean') ? forceState : !isSettingsOpen;
        if (isSettingsOpen) {
            document.getElementById('cfg-name').value = userConfig.userName;
            document.getElementById('cfg-role').value = userConfig.targetRole;
            document.getElementById('cfg-apikey').value = userConfig.apiKey;
            document.getElementById('cfg-bio').value = userConfig.userBio;
            document.getElementById('cfg-style').value = userConfig.responseStyle;
            document.getElementById('cfg-tone').value = userConfig.answerTone;
            document.getElementById('cfg-delay').value = String(userConfig.silenceDelay);
            document.getElementById('cfg-fontsize').value = String(userConfig.fontSize);
            opacityInput.value = String(userConfig.boxOpacity);
            opacityLabel.innerText = `${Math.round(userConfig.boxOpacity * 100)}%`;
            document.getElementById('cfg-hide-cc').checked = Boolean(userConfig.hideMeetCaptions);
            document.getElementById('cfg-ignore-self').checked = Boolean(userConfig.ignoreSelfVoice);

            chatBox.style.display = "none";
            settingsPanel.style.display = "flex";
            gearBtn.classList.add('is-active');
        } else {
            applyVisualPreferences();
            settingsPanel.style.display = "none";
            chatBox.style.display = "flex";
            gearBtn.classList.remove('is-active');
        }
    }

    gearBtn.addEventListener('click', () => toggleSettings());
    document.getElementById('btn-close-settings').addEventListener('click', () => toggleSettings(false));

    document.querySelectorAll('.settings-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.settings-tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const target = btn.getAttribute('data-tab');
            document.getElementById('tab-setup').style.display = (target === 'setup') ? 'flex' : 'none';
            document.getElementById('tab-prefs').style.display = (target === 'prefs') ? 'flex' : 'none';
            document.getElementById('tab-help').style.display = (target === 'help') ? 'flex' : 'none';
        });
    });

    document.getElementById('btn-toggle-key-vis').addEventListener('click', () => {
        const keyInput = document.getElementById('cfg-apikey');
        keyInput.type = (keyInput.type === 'password') ? 'text' : 'password';
    });

    document.getElementById('btn-save-settings').addEventListener('click', (e) => {
        saveSettingsToStorage({
            userName: document.getElementById('cfg-name').value.trim() || "Candidate",
            targetRole: document.getElementById('cfg-role').value.trim() || "Professional",
            apiKey: document.getElementById('cfg-apikey').value.trim(),
            userBio: document.getElementById('cfg-bio').value.trim(),
            responseStyle: document.getElementById('cfg-style').value,
            answerTone: document.getElementById('cfg-tone').value,
            silenceDelay: parseInt(document.getElementById('cfg-delay').value, 10) || 1300,
            fontSize: document.getElementById('cfg-fontsize').value || "15",
            boxOpacity: parseFloat(opacityInput.value) || 0.70,
            hideMeetCaptions: document.getElementById('cfg-hide-cc').checked,
            ignoreSelfVoice: document.getElementById('cfg-ignore-self').checked
        }, () => {
            e.target.innerText = "✅ Saved!";
            setTimeout(() => {
                e.target.innerText = "💾 Save & Apply";
                toggleSettings(false);
                checkInitialKeyPrompt();
            }, 600);
        });
    });

    document.getElementById('btn-reset-settings').addEventListener('click', (e) => {
        document.getElementById('cfg-name').value = DEFAULT_CONFIG.userName;
        document.getElementById('cfg-role').value = DEFAULT_CONFIG.targetRole;
        document.getElementById('cfg-bio').value = DEFAULT_CONFIG.userBio;
        document.getElementById('cfg-style').value = DEFAULT_CONFIG.responseStyle;
        document.getElementById('cfg-tone').value = DEFAULT_CONFIG.answerTone;
        document.getElementById('cfg-delay').value = String(DEFAULT_CONFIG.silenceDelay);
        document.getElementById('cfg-fontsize').value = String(DEFAULT_CONFIG.fontSize);
        opacityInput.value = String(DEFAULT_CONFIG.boxOpacity);
        opacityLabel.innerText = `${Math.round(DEFAULT_CONFIG.boxOpacity * 100)}%`;
        document.getElementById('cfg-hide-cc').checked = DEFAULT_CONFIG.hideMeetCaptions;
        document.getElementById('cfg-ignore-self').checked = DEFAULT_CONFIG.ignoreSelfVoice;

        e.target.innerText = "✓ Defaults Loaded";
        setTimeout(() => { e.target.innerText = "🔄 Reset"; }, 1200);
    });
}

// Accurate CC Status Check (Fixes false "CC OFF" indicator)
function checkCaptionsStatus() {
    const indicator = document.getElementById('cc-indicator');
    if (!indicator) return;

    const ccOffBtn = document.querySelector(
        'button[aria-label*="Turn off captions" i], button[aria-label*="Disable captions" i], button[aria-label*="captions" i][aria-pressed="true"]'
    );
    const activeCaptionContainer = document.querySelector(
        'div[role="region"][aria-label*="caption" i], div[aria-label*="caption" i], div.nMHgad, div[jsname="YSxPC"]'
    );

    if (ccOffBtn || (activeCaptionContainer && activeCaptionContainer.innerText.trim().length > 0)) {
        indicator.innerText = "🟢ON(Enter)";
        indicator.style.color = "#00FF7F";
    } else {
        indicator.innerText = "🔴OFF (Enter)";
        indicator.style.color = "#FF4500";
    }
}

// 3. UNIVERSAL CAPTION EXTRACTOR
function extractActiveCaption() {
    const regionSelectors = [
        'div[role="region"][aria-label*="caption" i]',
        'div[aria-label*="caption" i]',
        'div.nMHgad',
        'div[jsname="YSxPC"]',
        'div[jsname="tgaKEf"]',
        'div[jscontroller="D1tHje"]',
        'div.a4bIc',
        'div.iTTPOb'
    ];

    let captionRegion = null;
    for (const sel of regionSelectors) {
        const els = document.querySelectorAll(sel);
        for (const el of els) {
            if (el.closest('#biruk-teleprompter') || el.closest('#biruk-minimized-icon')) continue;
            if (el.tagName === 'BUTTON' || el.getAttribute('role') === 'button') continue;
            const txt = el.innerText ? el.innerText.trim() : "";
            if (txt.length > 0) {
                captionRegion = el;
                break;
            }
        }
        if (captionRegion) break;
    }

    if (!captionRegion) return null;

    // A. Deepest single-speaker turn blocks
    const candidateRows = Array.from(captionRegion.querySelectorAll('div')).filter(div => {
        if (div.closest('#biruk-teleprompter')) return false;
        if (div.querySelector('button, [role="button"]')) return false;
        const txt = div.innerText ? div.innerText.trim() : "";
        if (!txt || txt.toLowerCase().includes("open caption settings") || txt.toLowerCase().includes("format_size")) return false;
        const lines = txt.split('\n').map(l => l.trim()).filter(Boolean);
        return lines.length >= 2 && lines.length <= 8 && lines[0].length <= 35;
    });

    if (candidateRows.length > 0) {
        for (let i = candidateRows.length - 1; i >= 0; i--) {
            const parsed = parseSpeakerLines(candidateRows[i].innerText);
            if (parsed && parsed.speech) return parsed;
        }
    }

    // B. Fallback: Avatar <img> anchored extraction
    const avatars = captionRegion.querySelectorAll('img');
    if (avatars.length > 0) {
        const lastAvatar = avatars[avatars.length - 1];
        let row = lastAvatar.parentElement;
        for (let step = 0; step < 5 && row; step++) {
            if (row.querySelectorAll('img').length > 1) break;
            const txt = row.innerText ? row.innerText.trim() : "";
            if (txt.length > 0) {
                if (row.parentElement && row.parentElement.querySelectorAll('img').length === 1) {
                    const pTxt = row.parentElement.innerText.trim();
                    if (!pTxt.toLowerCase().includes("open caption settings")) {
                        row = row.parentElement;
                    }
                }
                const parsed = parseSpeakerLines(row.innerText);
                if (parsed) return parsed;
            }
            row = row.parentElement;
        }
    }

    const rawFull = captionRegion.innerText ? captionRegion.innerText.trim() : "";
    return parseSpeakerLines(rawFull);
}

function parseSpeakerLines(raw) {
    if (!raw) return null;
    const lines = raw.split('\n')
        .map(l => l.trim())
        .filter(l => {
            if (!l) return false;
            const low = l.toLowerCase();
            if (TOOLBAR_WORDS.has(low)) return false;
            if (low.includes("open caption settings") || low.includes("font size") || low.includes("font color")) return false;
            if (SYSTEM_ALERTS.some(a => low.includes(a))) return false;
            return true;
        });

    if (lines.length === 0) return null;
    if (lines.length === 1) return { speaker: "Interviewer", speech: lines[0] };
    return { speaker: lines[0], speech: lines.slice(1).join(" ") };
}

// 4. MARK SPOKEN WORDS ON TELEPROMPTER
function markSpokenWords(spokenSentence) {
    if (activeAiWords.length === 0 || activeWordElements.length === 0) return;

    const spokenClean = spokenSentence.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
    if (!spokenClean) return;

    const recentSpoken = spokenClean.split(/\s+/).slice(-6);
    const searchLimit = Math.min(activeAiWords.length, currentMarkIndex + 10);

    for (let j = currentMarkIndex; j < searchLimit; j++) {
        const targetWord = activeAiWords[j];
        if (!targetWord || targetWord.length < 2) continue;

        const matched = recentSpoken.some(sw => 
            sw === targetWord || (sw.length >= 4 && targetWord.startsWith(sw.slice(0, 4)))
        );

        if (matched) {
            for (let k = currentMarkIndex; k <= j; k++) {
                if (activeWordElements[k]) {
                    activeWordElements[k].classList.add('spoken-word');
                }
            }
            currentMarkIndex = j + 1;
        }
    }
}

// 5. Real-time Watcher (Controlled strictly by ▶ Start / ⏹ Stop)
function startSafeVoiceWatcher() {
    setInterval(() => {
        checkCaptionsStatus();
        if (!isRunning || isSettingsOpen) return;

        const captionData = extractActiveCaption();
        if (!captionData || !captionData.speech) return;

        const { speaker, speech } = captionData;
        const isSelf = (speaker.toLowerCase() === "you");

        // 1. Always block reading of AI suggested answer & highlight words instead
        if (isReadingAiAnswer(speech, isSelf)) {
            if (speech !== lastSpokenSelfText) {
                lastSpokenSelfText = speech;
                markSpokenWords(speech);
            }
            if (currentQuestionBubble) {
                currentQuestionBubble.remove();
                currentQuestionBubble = null;
            }
            clearTimeout(silenceTimer);
            return;
        }

        // 2. If user opted to ignore "You" in Settings
        if (isSelf && userConfig.ignoreSelfVoice) {
            if (speech !== lastSpokenSelfText) {
                lastSpokenSelfText = speech;
                markSpokenWords(speech);
            }
            return;
        }

        if (isPureFiller(speech)) return;
        if (speech === lastDetectedSpeech) return;
        lastDetectedSpeech = speech;

        const chatBox = document.getElementById('copilot-chat-container');
        if (!chatBox) return;

        if (!currentQuestionBubble) {
            currentQuestionBubble = document.createElement('div');
            currentQuestionBubble.className = "chat-bubble question-msg";
            chatBox.appendChild(currentQuestionBubble);
        }

        const displaySpeaker = isSelf ? "Interviewer / Question" : `Interviewer (${escapeHtml(speaker)})`;
        // Hanga inni xumurutti mallattoo '• Listening...' agarsiisa
        currentQuestionBubble.innerHTML = `<span class="speaker-tag-left">${displaySpeaker} <span style="color:#FFD700; font-size:0.65rem;">• Listening...</span></span>${escapeHtml(speech)}`;
        chatBox.scrollTop = chatBox.scrollHeight;

        // Smart Wait Delay: Hanga himni sun dhugumaan xumurutti xiinxalee eega!
        const waitDelay = calculateSmartWaitDelay(speech, userConfig.silenceDelay);

        clearTimeout(silenceTimer);
        silenceTimer = setTimeout(() => {
            if (!isRunning) return;
            if (isReadingAiAnswer(speech, isSelf)) {
                if (currentQuestionBubble) {
                    currentQuestionBubble.remove();
                    currentQuestionBubble = null;
                }
                return;
            }

            if (!isPureFiller(speech) && speech !== currentQuestionText) {
                // Mallattoo 'Listening...' balleessii qulqullinaan cufi
                if (currentQuestionBubble) {
                    currentQuestionBubble.innerHTML = `<span class="speaker-tag-left">${displaySpeaker}</span>${escapeHtml(speech)}`;
                }
                currentQuestionText = speech;
                currentQuestionBubble = null;
                requestAiAnswer(speech);
            }
        }, waitDelay);

    }, 300);
}

// 6. Request AI Answer
function requestAiAnswer(question) {
    const chatBox = document.getElementById('copilot-chat-container');
    if (!chatBox) return;

    if (!userConfig.apiKey) {
        const warnBubble = document.createElement('div');
        warnBubble.className = "chat-bubble ai-msg";
        warnBubble.innerHTML = `<span class="speaker-tag-right" style="color:#FFD700;">Setup Required</span>Please click the <b>⚙️ Settings</b> icon (top-right) and paste your Groq API Key!`;
        chatBox.appendChild(warnBubble);
        chatBox.scrollTop = chatBox.scrollHeight;
        return;
    }

    const aiBubble = document.createElement('div');
    aiBubble.className = "chat-bubble ai-msg";
    aiBubble.innerHTML = `<span class="speaker-tag-right">${escapeHtml(userConfig.userName)} (Suggested Answer)</span><span class="pulse-text">Thinking fast...</span>`;
    chatBox.appendChild(aiBubble);
    chatBox.scrollTop = chatBox.scrollHeight;

    chrome.runtime.sendMessage({
        action: "call_groq",
        apiKey: userConfig.apiKey,
        systemPrompt: buildSystemPrompt(),
        question: question
    }, (res) => {
        if (res && res.success) {
            const sentences = res.text.trim().match(/[^.!?]+[.!?]*/g) || [res.text.trim()];
            let wordIdx = 0;
            const linesHtml = sentences.map(sentence => {
                const words = sentence.trim().split(/\s+/).filter(Boolean);
                const wordsHtml = words.map(w => `<span class="ai-word" data-idx="${wordIdx++}">${escapeHtml(w)}</span>`).join(" ");
                return `<span class="prompter-line">${wordsHtml}</span>`;
            }).join("");

            aiBubble.innerHTML = `<span class="speaker-tag-right">${escapeHtml(userConfig.userName)} (Suggested Answer)</span><div class="ai-words-container">${linesHtml}</div>`;

            activeWordElements = Array.from(aiBubble.querySelectorAll('.ai-word'));
            activeAiWords = activeWordElements.map(el => el.innerText.toLowerCase().replace(/[^a-z0-9]/g, ''));
            currentMarkIndex = 0;

            recentAiWordSet = new Set(activeAiWords.filter(w => w.length >= 3));
        } else {
            aiBubble.innerHTML = `<span class="speaker-tag-right" style="color:#ff4444;">Error</span>${escapeHtml(res?.error || "Failed to generate answer")}`;
        }
        chatBox.scrollTop = chatBox.scrollHeight;
    });
}

// 7. Draggable ONLY via Header Bar
function makeHeaderDraggable(hud) {
    const header = hud.querySelector('.copilot-header');
    if (!header) return;

    let p1 = 0, p2 = 0, p3 = 0, p4 = 0;
    header.onmousedown = (e) => {
        if (e.target.closest('button')) return;
        e.preventDefault();
        const rect = hud.getBoundingClientRect();
        hud.style.left = rect.left + "px";
        hud.style.top = rect.top + "px";
        hud.style.transform = "none";

        p3 = e.clientX;
        p4 = e.clientY;
        document.onmouseup = () => { document.onmouseup = null; document.onmousemove = null; };
        document.onmousemove = (e2) => {
            p1 = p3 - e2.clientX;
            p2 = p4 - e2.clientY;
            p3 = e2.clientX;
            p4 = e2.clientY;
            const maxLeft = Math.max(0, window.innerWidth - hud.offsetWidth);
            const maxTop = Math.max(0, window.innerHeight - hud.offsetHeight);
            const nextLeft = Math.min(maxLeft, Math.max(0, hud.offsetLeft - p1));
            const nextTop = Math.min(maxTop, Math.max(0, hud.offsetTop - p2));
            hud.style.top = nextTop + "px";
            hud.style.left = nextLeft + "px";
        };
    };
}

// Listen for toolbar icon clicks from background.js
if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((request) => {
        if (request?.action === "toggle_hud") {
            let hud = document.getElementById('biruk-teleprompter');
            let miniIcon = document.getElementById('biruk-minimized-icon');
            if (!hud) {
                injectTeleprompter();
                hud = document.getElementById('biruk-teleprompter');
                miniIcon = document.getElementById('biruk-minimized-icon');
            }
            if (!hud) return;

            const isHidden = hud.style.display === "none";
            if (isHidden) {
                hud.style.display = "flex";
                if (miniIcon) miniIcon.style.display = "none";
            } else {
                hud.style.display = "none";
                if (miniIcon) miniIcon.style.display = "flex";
            }
        }
    });
}

// Initialize cleanly after Meet loads
window.addEventListener('load', () => {
    setTimeout(() => {
        loadSettings(() => {
            injectTeleprompter();
            startSafeVoiceWatcher();
        });
    }, 2000);
});