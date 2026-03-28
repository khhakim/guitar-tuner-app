/*
 * AI Prompt Suggestion: "Generate vanilla JS app initialization logic that handles tab switching for three tabs (Tuner, Chords, Metronome) using ARIA roles to manage states. Add clean up hooks when tabs become inactive."
 * Edge Case Handling: When switching away from Tuner, ensure event broadcasts happen so the microphone process is paused to save battery; resume when focused.
 * Improvement Suggestion: Save the last visited tab in localStorage and restore it on reload.
 */

document.addEventListener('DOMContentLoaded', () => {
    const tabs = document.querySelectorAll('.tab-button');
    const panels = document.querySelectorAll('.panel');

    // Simple EventEmitter to broadcast tab changes to submodules
    const EventBus = new EventTarget();
    window.AppEvents = EventBus;

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            // Remove active class from all tabs & panels
            tabs.forEach(t => t.classList.remove('active'));
            tabs.forEach(t => t.setAttribute('aria-selected', 'false'));
            panels.forEach(p => p.classList.remove('active'));

            // Set current active
            tab.classList.add('active');
            tab.setAttribute('aria-selected', 'true');
            const targetId = tab.getAttribute('aria-controls');
            document.getElementById(targetId).classList.add('active');

            // Dispatch event so individual modules can initialize/pause safely
            const event = new CustomEvent('tabChanged', { detail: { targetId } });
            window.AppEvents.dispatchEvent(event);
        });
    });
});
