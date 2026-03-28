/*
 * AI Prompt Suggestion: "Generate a precise Web Audio API metronome using a scheduling algorithm with lookahead based on audio context time to avoid JavaScript timer drift. Ensure it supports multiple time signatures, adjustable BPM, a tap-tempo feature, and synchronizes a visual DOM indicator with the audio beats."
 * Edge Case Handling: 
 *   - Tap Tempo Spikes: Averages the last 4 taps and ignores taps that are too far apart (e.g. > 2 seconds) to reset the counter.
 *   - Background throttling: Even if requestAnimationFrame (for visuals) is throttled when the tab is inactive, the AudioContext lookahead timer ensures the audio click remains perfectly in sync.
 * Improvement Suggestion: Add a sound library of different click types (woodblock, cowbell, digital click) so the user can choose their preferred sound.
 */

class Metronome {
    constructor() {
        this.audioContext = null;
        this.isPlaying = false;
        
        // Settings
        this.bpm = 120;
        this.beatsPerMeasure = 4;
        
        // Scheduling
        this.lookahead = 25.0; // ms
        this.scheduleAheadTime = 0.1; // s
        this.nextNoteTime = 0.0;
        this.currentQuarterNote = 0;
        this.timerID = null;
        
        // Tap Tempo
        this.tapTimes = [];
        this.lastTapTime = 0;

        // Visual Sync queue
        this.notesInQueue = [];
        this.animationId = null;

        // UI Elements
        this.playPauseBtn = document.getElementById('play-pause-btn');
        this.bpmValue = document.getElementById('bpm-value');
        this.bpmSlider = document.getElementById('bpm-slider');
        this.bpmMinus = document.getElementById('bpm-minus');
        this.bpmPlus = document.getElementById('bpm-plus');
        this.tapTempoBtn = document.getElementById('tap-tempo-btn');
        this.timeSignatureSelect = document.getElementById('time-signature');
        this.beatIndicator = document.getElementById('beat-indicator');

        this.initEventListeners();
    }

    initEventListeners() {
        if (!this.playPauseBtn) return;

        this.playPauseBtn.addEventListener('click', () => {
            if (this.isPlaying) {
                this.stop();
            } else {
                this.start();
            }
        });

        this.bpmSlider.addEventListener('input', (e) => this.setBPM(parseInt(e.target.value)));
        
        this.bpmMinus.addEventListener('click', () => this.setBPM(this.bpm - 1));
        this.bpmPlus.addEventListener('click', () => this.setBPM(this.bpm + 1));

        this.tapTempoBtn.addEventListener('click', () => this.handleTapTempo());

        this.timeSignatureSelect.addEventListener('change', (e) => {
            this.beatsPerMeasure = parseInt(e.target.value);
        });

        // Handle App Tab changes
        window.AppEvents.addEventListener('tabChanged', (e) => {
            if (e.detail.targetId !== 'metronome-panel' && this.isPlaying) {
                // Keep playing if user leaves tab? 
                // Usually metronome should keep playing in background so we don't pause it here.
                // It helps during practice switching back and forth.
            }
        });
    }

    setBPM(newBPM) {
        if (newBPM >= 40 && newBPM <= 240) {
            this.bpm = newBPM;
            this.bpmValue.innerText = this.bpm;
            this.bpmSlider.value = this.bpm;
        }
    }

    handleTapTempo() {
        const now = performance.now();
        
        // Reset if more than 2 seconds since last tap
        if (now - this.lastTapTime > 2000) {
            this.tapTimes = [];
        }
        
        this.tapTimes.push(now);
        this.lastTapTime = now;

        if (this.tapTimes.length > 4) {
            this.tapTimes.shift(); // Keep only last 4 taps
        }

        if (this.tapTimes.length > 1) {
            let sumIntervals = 0;
            for (let i = 1; i < this.tapTimes.length; i++) {
                sumIntervals += (this.tapTimes[i] - this.tapTimes[i - 1]);
            }
            const averageInterval = sumIntervals / (this.tapTimes.length - 1);
            const calculatedBPM = Math.round(60000 / averageInterval);
            
            // Clamp to bounds
            this.setBPM(Math.max(40, Math.min(240, calculatedBPM)));
        }
    }

    nextNote() {
        const secondsPerBeat = 60.0 / this.bpm;
        this.nextNoteTime += secondsPerBeat;
        this.currentQuarterNote++;
        if (this.currentQuarterNote >= this.beatsPerMeasure) {
            this.currentQuarterNote = 0;
        }
    }

    scheduleNote(beatNumber, time) {
        this.notesInQueue.push({ note: beatNumber, time: time });

        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();

        // High pitch for beat 0, lower for other beats
        if (beatNumber === 0) {
            osc.frequency.value = 880.0;
        } else {
            osc.frequency.value = 440.0;
        }

        osc.connect(gain);
        gain.connect(this.audioContext.destination);

        // Click envelope
        gain.gain.setValueAtTime(1, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);

        osc.start(time);
        osc.stop(time + 0.1);
    }

    scheduler() {
        while (this.nextNoteTime < this.audioContext.currentTime + this.scheduleAheadTime) {
            this.scheduleNote(this.currentQuarterNote, this.nextNoteTime);
            this.nextNote();
        }
        this.timerID = setTimeout(() => this.scheduler(), this.lookahead);
    }

    drawLoop() {
        if (!this.isPlaying) return;

        let currentTime = this.audioContext.currentTime;
        let currentNote = -1;

        // Find the note that is currently playing
        while (this.notesInQueue.length && this.notesInQueue[0].time < currentTime) {
            currentNote = this.notesInQueue[0].note;
            this.notesInQueue.shift();
        }

        if (currentNote !== -1) {
            this.beatIndicator.classList.remove('pulse', 'pulse-accent');
            // Trigger reflow to restart CSS animation
            void this.beatIndicator.offsetWidth; 
            
            if (currentNote === 0) {
                this.beatIndicator.classList.add('pulse-accent');
            } else {
                this.beatIndicator.classList.add('pulse');
            }
        }

        this.animationId = requestAnimationFrame(() => this.drawLoop());
    }

    start() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        
        this.isPlaying = true;
        this.playPauseBtn.innerText = 'Stop';
        this.playPauseBtn.style.backgroundColor = 'var(--bad-tune)';
        
        this.currentQuarterNote = 0;
        this.nextNoteTime = this.audioContext.currentTime + 0.05;
        this.scheduler();
        this.animationId = requestAnimationFrame(() => this.drawLoop());
    }

    stop() {
        this.isPlaying = false;
        this.playPauseBtn.innerText = 'Start';
        this.playPauseBtn.style.backgroundColor = '';
        clearTimeout(this.timerID);
        cancelAnimationFrame(this.animationId);
        
        this.beatIndicator.classList.remove('pulse', 'pulse-accent');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.metronomeModule = new Metronome();
});
