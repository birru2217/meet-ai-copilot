<p align="center">
  <img src="icons/icon128.png" alt="MeetAI Copilot Logo" width="110" height="110" />
</p>

<h1 align="center">MeetAI Copilot</h1>

<p align="center">
  <strong>Real-time AI interview &amp; meeting copilot for Google Meet — 100% free, private &amp; open-source.</strong><br/>
  Live captions, smart silence detection, gold karaoke answer tracking, and custom user profiles inside a sleek frosted-glass HUD.
</p>

<p align="center">
  <a href="https://github.com/birru2217/meet-ai-copilot/stargazers">
    <img src="https://img.shields.io/github/stars/birru2217/meet-ai-copilot?style=for-the-badge&color=00FF7F" alt="GitHub Stars" />
  </a>
  <a href="https://github.com/birru2217/meet-ai-copilot/releases/latest">
    <img src="https://img.shields.io/github/v/release/birru2217/meet-ai-copilot?style=for-the-badge&color=38BDF8" alt="Latest Release" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-gold?style=for-the-badge" alt="License MIT" />
  </a>
  <a href="manifest.json">
    <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-00FF7F?style=for-the-badge" alt="Chrome Extension MV3" />
  </a>
</p>

> ⭐ **If MeetAI Copilot helps you in your interviews or meetings, please [Star this repository](https://github.com/birru2217/meet-ai-copilot/stargazers) — it helps others discover it!**

---

## 🖥️ Live Preview

![MeetAI Copilot Live Preview](assets/preview.png)

---

## ✨ Why MeetAI Copilot?

- **🎙️ Live Google Meet Captions (`CC ON`):** Automatically captures real-time captions from Google Meet and optionally hides Meet's native bottom subtitles so they appear cleanly inside your HUD.
- **🧠 Smart Sentence Completeness Analyzer:** Distinguishes incomplete pauses from finished questions so the AI waits until the interviewer or speaker finishes talking before generating.
- **🎤 Live Karaoke Word Marker:** Highlights each word in **Gold (`#FFD700`)** as you read the suggested answer aloud, keeping your delivery natural and effortless.
- **🛡️ Smart Echo Shield:** Detects when you are reading the suggested answer out loud so your own voice never triggers duplicate AI requests.
- **🪟 Resizable Frosted-Glass HUD:** Drag, resize, adjust opacity/font size, or minimize to a compact floating pill (`✖`).
- **⚙️ Zero-Code In-App Settings:** Configure your name, target role, skills/resume context, answer length, tone, and Groq API key directly inside `⚙️ Settings`.

---

## 🚀 Direct Download & 5-Step Installation

### 👉 [**Direct Download — Latest Release (`MeetAI-Copilot-v2.0.zip`)**](https://github.com/birru2217/meet-ai-copilot/releases/latest)

1. **Download** the latest ZIP archive from [**GitHub Releases**](https://github.com/birru2217/meet-ai-copilot/releases/latest).
2. **Extract** the ZIP folder anywhere on your computer (keep the folder in a permanent place).
3. Open **`chrome://extensions/`** in Google Chrome and toggle **Developer mode** ON (top-right corner).
4. Click **Load unpacked** and select the extracted folder (the one containing `manifest.json`).
5. Join a **Google Meet** call, click **`⚙️` (Settings)** in the HUD, paste your free Groq API Key from [`console.groq.com/keys`](https://console.groq.com/keys), click **Save & Apply**, and press **`Enter`** or **`▶ Start`**.

---

## ❓ Frequently Asked Questions (FAQ)

<details>
<summary><strong>How do I get a free Groq API key in 30 seconds?</strong></summary>

1. Visit [`console.groq.com/keys`](https://console.groq.com/keys) and sign in with Google or GitHub (no credit card required).
2. Click **Create API Key**, give it a name (e.g., `meet-copilot`), and copy the `gsk_...` key.
3. Open Google Meet, click **`⚙️`** on the MeetAI Copilot HUD, paste your key, and click **Save & Apply**.

</details>

<details>
<summary><strong>Is my API key and conversation data private?</strong></summary>

**Yes — 100% local browser privacy.**
- Your Groq API key and personal profile are stored **only in your local browser** via `chrome.storage.local`.
- There are **zero intermediate servers, analytics, or tracking**. Transcripts are sent directly from your Chrome extension to Groq's official API (`https://api.groq.com/openai/v1/chat/completions`).

</details>

<details>
<summary><strong>Does it work in languages or roles other than software engineering?</strong></summary>

Yes! Open **`⚙️ Settings`** and customize your **Target Role**, **Background / Skills**, **Tone**, and **Answer Length** for any technical, product, business, or behavioral interview or meeting.

</details>

---

## 🤝 Contributing & Feedback

Found a bug or have an idea for a new feature?
- 🐛 [Report a Bug](../../issues/new?template=bug_report.md)
- 💡 [Request a Feature](../../issues/new?template=feature_request.md)

---

## 👨‍💻 Connect & Author

Built by **Biruk Tadesse**

- 🌐 **Portfolio:** [birru2217.github.io/portfolio](https://birru2217.github.io/portfolio/)
- 🐙 **GitHub:** [github.com/birru2217](https://github.com/birru2217)
- 💼 **LinkedIn:** [linkedin.com/in/biruktadesse1](https://www.linkedin.com/in/biruktadesse1)
- ✈️ **Telegram:** [t.me/brex2217](https://t.me/brex2217)
- ▶️ **YouTube:** [youtube.com/@brex-media](https://www.youtube.com/@brex-media)

---

> ⭐ **If MeetAI Copilot helps you in your interviews or meetings, please [Star this repository](https://github.com/birru2217/meet-ai-copilot/stargazers) — it helps others discover it!**

## 📄 License

This project is licensed under the [MIT License](LICENSE).
