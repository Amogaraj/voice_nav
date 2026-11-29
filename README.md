# VoicePath — Blind-User-Only Voice-First Navigation

**VoicePath** is a screen-reader-first, voice-controlled pedestrian navigation application built for blind and visually impaired users in India.

> **Safety Notice:** VoicePath supports independent walking but **never replaces** a white cane, guide dog, or awareness of surrounding hazards.

---

## Core Voice-First Journey

1. **Audio-Guided First-Time Setup:** Uses the browser language only as a suggestion (`navigator.language`), explains microphone and GPS permissions aloud, and lets the user select **English**, **Tamil**, **Hindi**, or **Malayalam** by voice or button. The selection is saved in `localStorage` with an accessible **Change Language** control in the header.
2. **Uncluttered Opening Experience:** Speaks `"Welcome to VoicePath. I can help you navigate to your destination. Press the microphone button and tell me where you want to go."` with one central microphone button (`M` or `Spacebar`).
3. **Voice-First Destination Search & Confirmation:** Say e.g. `"Take me to Coimbatore Railway Station."` VoicePath captures real speech, searches OpenStreetMap Nominatim (with Photon OSM fallback), reads the found destination (`"I found ... Is this your destination?"`), and starts navigation only after confirmation.
4. **Automatic GPS & Pedestrian Routing:** After confirmation, VoicePath refines high-accuracy Browser Geolocation (`acquireReliablePosition`) rather than accepting coarse `±100,000m` IP fixes, calculates a real pedestrian route (`FOSSGIS OSRM Foot` primary + `Valhalla Pedestrian` fallback), displays an optional dark-themed interactive Leaflet + OpenStreetMap route view with **Recenter**, and speaks turn-by-turn directions, remaining distance/time, GPS accuracy, approaching alerts, and arrival announcements.
5. **Voice Commands During Navigation:**
   - `"Where am I?"`
   - `"Repeat direction."`
   - `"How far is the next turn?"`
   - `"How far is my destination?"`
   - `"Pause navigation."`
   - `"Continue navigation."`
   - `"Stop navigation."`
   - `"Help."`

---

## External Services & Configuration

VoicePath requires **no private API keys** and exposes zero secrets in frontend code. It uses free public OpenStreetMap ecosystem services:
- **Map Tiles:** OpenStreetMap (`https://tile.openstreetmap.org`)
- **Destination Search & Reverse Geocoding:** Nominatim (`https://nominatim.openstreetmap.org`) with Photon OSM (`https://photon.komoot.io`) fallback
- **Pedestrian Walking Routes:** FOSSGIS OSRM Foot (`https://routing.openstreetmap.de/routed-foot`) with Valhalla Pedestrian (`https://valhalla1.openstreetmap.de/route`) fallback

---

## Tech Stack

- **Frontend:** React 19, Vite, JavaScript (ES Modules), HTML5, CSS3, GSAP (`gsap`)
- **Audio & Speech:** `wavtools` (`WavRecorder` for verified mic capture & live frequency wave feedback), Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`), `SpeechSynthesis` API
- **Location, Search & Pedestrian Routing:** Browser Geolocation API, OpenStreetMap Nominatim + Photon OSM fallback, FOSSGIS OSRM Foot + Valhalla Pedestrian

---

## Project Structure

```text
src/
├── components/
│   ├── AudioWaveVisualizer.jsx   # Decorative audio-only FFT wave visualizer (aria-hidden)
│   ├── FirstTimeSetup.jsx        # Audio-guided language & permission setup
│   ├── Icons.jsx                 # Accessible inline SVG icons
│   ├── SafetyBanner.jsx          # Persistent mobility-aid safety notice
│   ├── ScreenReaderAnnouncer.jsx # Centralized aria-live polite/assertive regions
│   └── VoiceCompanion.jsx        # Focused voice-first home, confirm & navigation view
├── i18n/
│   ├── accessibilityStrings.js   # Localized voice & accessibility prompts
│   ├── blindFlowStrings.js       # Blind-user voice-first flow prompts
│   └── translations.js           # Merged localization dictionary (en, ta, hi, ml)
├── services/
│   ├── destinationSearch.js      # Nominatim + Photon OSM search & reverse geocode
│   ├── geolocationService.js     # Real browser Geolocation wrapper
│   ├── microphoneCapture.js      # wavtools WavRecorder mic capture & diagnostics
│   ├── navigationEngine.js       # Query extraction, commands, progress & arrival logic
│   ├── routingService.js         # OSRM Foot + Valhalla pedestrian routing
│   ├── speechOutput.js           # SpeechSynthesis wrapper & repeat/stop controls
│   └── voiceInput.js             # Repaired Web Speech API wrapper
├── App.jsx                       # End-to-end voice-first orchestration
├── App.css                       # High-contrast Midnight Navigation Light/Dark styles
├── index.css                     # WCAG 2.2 AA color tokens & focus styles
└── main.jsx                      # React entry point
tests/
├── navigationEngine.test.js      # Unit tests for commands, queries & navigation math
└── voiceAndMic.test.js           # Unit tests for microphoneCapture & voiceInput
```

---

## Installation & Running Locally

```bash
npm install
npm run dev
```

Run automated tests, linter, and production build:

```bash
npm test
npm run lint
npm run build
```
