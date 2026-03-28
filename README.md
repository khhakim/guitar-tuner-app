# Guitar Tuner Web App

A minimalist, browser-based Guitar Tuner App built with vanilla JavaScript, HTML5, and CSS3. It leverages the Web Audio API for real-time pitch detection, chord synthesis, and metronome scheduling. Targeted towards intermediate guitarists, the app features:

1. **Real-Time Chromatic Tuner**: Autocorrelation pitch detection, manual string selection.
2. **Chord Library**: Searchable database of common chords, SVG fretboard rendering, reference tones.
3. **Metronome**: Precise Web Audio API scheduling, tap tempo, visual beat syncing.

## Setup Instructions

No build step is required! Since this is a vanilla JS application:

1. Open the project folder.
2. Double-click on `index.html` to open it in your browser (Chrome, Firefox, or Safari).
3. OR run a lightweight local server (e.g., `npx serve .` or `python3 -m http.server`) for a better development experience and strict CORS/AudioContext compatibility.

## Modules & AI integration

This app was built utilizing AI assistance in the Google IDE environment. Examples of AI prompts are included throughout the module headers to help generate, test, or refine the codebase.

### 1. App Shell (`index.html`, `style.css`, `app.js`)
- **AI Prompt Suggestion**: *"Generate vanilla JS app initialization logic that handles tab switching for three tabs (Tuner, Chords, Metronome) using ARIA roles. Add clean up hooks when tabs become inactive."*
- **Edge cases**: Managing CSS for small viewport scaling; halting resources when switching tabs.
- **Improvement Suggestion**: Add a manifest to turn it into a Progressive Web App (PWA), and save the last active tab in `localStorage`.

### 2. Tuner (`tuner.js`)
- **AI Prompt Suggestion**: *"Generate a guitar tuner script using the Web Audio API and an Autocorrelation algorithm for pitch detection. It should map the detected frequency to the nearest musical note, calculate the cents deviation, and rotate a UI needle accordingly. Include error handling for microphone permissions."*
- **Edge cases**: Microphone access denied (shows a robust fallback UI); Noise/Silence handling (utilizes an RMS threshold to ignore background noise).
- **Improvement Suggestion**: Offload pitch detection math to an `AudioWorklet` to keep the main UI thread 100% free and avoid audio dropouts.

### 3. Chords (`chords.js`)
- **AI Prompt Suggestion**: *"Generate a guitar chord library module storing a dictionary of common major, minor, 7th, and sus chords. Provide an SVG-based rendering function for displaying fretboard diagrams and an AudioContext function to play the chord's notes slightly arpeggiated."*
- **Edge cases**: Handles searches with no matches cleanly. Excludes muted strings (represented as `-1`) precisely from the Web Audio oscillator to avoid dissonant tones.
- **Improvement Suggestion**: Expand the database significantly by fetching from an external JSON API, caching it locally to preserve offline usage.

### 4. Metronome (`metronome.js`)
- **AI Prompt Suggestion**: *"Generate a precise Web Audio API metronome using a scheduling algorithm with lookahead based on audio context time to avoid JavaScript timer drift. Ensure it supports multiple time signatures, adjustable BPM, a tap-tempo feature, and synchronizes a visual DOM indicator with the audio beats."*
- **Edge cases**: Rapid recalculations on fast BPMs are stabilized via lookahead window. Background throttling of `requestAnimationFrame` is mitigated as audio relies purely on Web Audio timing context.
- **Improvement Suggestion**: Introduce a sound library drop-down letting users pick different click timbres (e.g., woodblock, digital beep, cowbell).
