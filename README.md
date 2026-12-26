<p align="center">
  <img src="icons/icon128.png" alt="MeetAI Copilot Logo" width="96" height="96" />
</p>

<h1 align="center">MeetAI Copilot v2.0</h1>

<p align="center">
  <strong>Real-time AI interview and meeting copilot for Google Meet.</strong><br/>
  Live transcription, smart silence detection, karaoke answer tracking, and custom user profiles — 100% free &amp; open-source.
</p>

---

## ✨ Key Features

- **Live Google Meet Captions:** Automatically extracts real-time captions from Google Meet and optionally hides Meet's native bottom subtitles so they appear only inside your HUD.
- **Smart Sentence Completeness Analyzer:** Distinguishes incomplete thoughts from finished questions and statements so the AI waits patiently until the speaker finishes talking.
- **Live Karaoke Word Marker:** Highlights each word in **Gold** as you read the suggested answer aloud, making delivery natural and effortless.
- **Smart Echo Shield:** Detects when you are reading the suggested answer out loud so your own voice does not trigger duplicate questions.
- **Resizable Mirror Glass HUD:** Drag, resize, adjust transparency/font size, or minimize to a sleek floating pill in the top-right corner (`✖`).
- **Zero-Code In-App Settings:** Configure your name, target role, background/skills, answer length, tone, and Groq API key directly inside the `⚙️ Settings` panel.

---

## 🚀 Installation Guide (Free via GitHub Releases)

1. Download **`MeetAI-Copilot-v2.0.zip`** from the [GitHub Releases](../../releases) section.
2. Extract the ZIP folder anywhere on your computer.
3. Open `chrome://extensions/` in Google Chrome and enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the extracted folder (the one containing `manifest.json`).
5. Join a Google Meet call, click **`⚙️ Settings`**, paste your free Groq API Key from [`console.groq.com/keys`](https://console.groq.com/keys), click **Save & Apply**, and press **`Enter`** or **`▶ Start`**.

---

## 🔒 Privacy & Security

- Your **Groq API key** and **personal profile** are stored **locally in your own browser** using `chrome.storage.local`.
- No analytics, tracking, or intermediate backend servers are used — questions are sent directly from your browser extension to Groq's official API (`https://api.groq.com/openai/v1/chat/completions`).

---

## 👨‍💻 Author

**Biruk Tadesse**
- GitHub: [github.com/birru2217](https://github.com/birru2217)
- Portfolio: [birru2217.github.io/portfolio](https://birru2217.github.io/portfolio/)

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
