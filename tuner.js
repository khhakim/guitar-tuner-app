/*
 * AI Prompt Suggestion: "Generate a guitar tuner script using the Web Audio API and an Autocorrelation algorithm for pitch detection. It should map the detected frequency to the nearest musical note, calculate the cents deviation, and rotate a UI needle accordingly. Include error handling for microphone permissions."
 * Edge Case Handling: 
 *   - Microphone Access Denied: Catches error and updates UI to inform the user.
 *   - Low volume/noise: Autocorrelation checks for RMS threshold to ignore background noise.
 * Improvement Suggestion: Use an AudioWorklet for pitch detection math to free up the main UI thread during heavy calculations and prevent audio dropout.
 */

class PitchDetector {
    constructor() {
        this.audioContext = null;
        this.analyser = null;
        this.microphone = null;
        this.isPlaying = false;
        
        // Configuration
        this.bufferSize = 2048;
        this.buffer = new Float32Array(this.bufferSize);
        this.animationId = null;

        // UI Elements
        this.noteDisplay = document.getElementById('note-display');
        this.freqValue = document.getElementById('freq-value');
        this.centsValue = document.getElementById('cents-value');
        this.tuningNeedle = document.getElementById('tuning-needle');
        this.micStatus = document.getElementById('mic-status');

        this.notes = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
        
        // Manual mode oscillator
        this.oscillator = null;
        
        // Threshold for noise gating
        this.rmsThreshold = 0.01;

        this.initEventListeners();
    }

    initEventListeners() {
        // Must wait for user gesture to start AudioContext to comply with browser policy
        const startAudio = () => {
            if (!this.audioContext) {
                this.startMic();
                document.removeEventListener('click', startAudio);
            }
        };
        document.addEventListener('click', startAudio);

        // Handle App Tab changes
        window.AppEvents.addEventListener('tabChanged', (e) => {
            if (e.detail.targetId === 'tuner-panel') {
                if (this.audioContext && this.audioContext.state === 'suspended') {
                    this.audioContext.resume();
                }
                this.isPlaying = true;
                this.updatePitch();
            } else {
                this.isPlaying = false;
                if (this.animationId) {
                    cancelAnimationFrame(this.animationId);
                }
                // Suspend audio context to save resources 
                if (this.audioContext && this.audioContext.state === 'running') {
                    this.audioContext.suspend();
                }
            }
        });

        // Manual mode buttons
        const stringBtns = document.querySelectorAll('.string-buttons button');
        stringBtns.forEach(btn => {
            const playTone = (e) => {
                e.preventDefault();
                // Ensure audio context is ready
                if (!this.audioContext) {
                    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
                }
                if (this.audioContext.state === 'suspended') {
                    this.audioContext.resume();
                }
                this.playReferenceTone(e.target.dataset.freq);
            };

            const stopTone = (e) => {
                e.preventDefault();
                this.stopReferenceTone();
            };

            btn.addEventListener('mousedown', playTone);
            btn.addEventListener('mouseup', stopTone);
            btn.addEventListener('mouseleave', stopTone);
            
            // Touch support
            btn.addEventListener('touchstart', playTone, {passive: false});
            btn.addEventListener('touchend', stopTone, {passive: false});
        });
    }

    async startMic() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = this.bufferSize;
            this.microphone = this.audioContext.createMediaStreamSource(stream);
            this.microphone.connect(this.analyser);
            
            this.micStatus.innerText = "Listening...";
            this.micStatus.classList.remove('error');
            
            this.isPlaying = true;
            this.updatePitch();
        } catch (err) {
            console.error(err);
            this.micStatus.innerText = "Microphone access denied. Please enable permissions.";
            this.micStatus.classList.add('error');
        }
    }

    // Autocorrelation algorithm to find fundamental frequency
    autoCorrelate(buf, sampleRate) {
        // 1. Calculate RMS volume to filter out silence
        let rms = 0;
        for (let i = 0; i < buf.length; i++) {
            rms += buf[i] * buf[i];
        }
        rms = Math.sqrt(rms / buf.length);
        if (rms < this.rmsThreshold) return -1; // Not enough signal

        // 2. Find range in the buffer
        let r1 = 0;
        let r2 = buf.length - 1;
        let thres = 0.2;
        for (let i = 0; i < buf.length / 2; i++) {
            if (Math.abs(buf[i]) < thres) { r1 = i; break; }
        }
        for (let i = 1; i < buf.length / 2; i++) {
            if (Math.abs(buf[buf.length - i]) < thres) { r2 = buf.length - i; break; }
        }

        buf = buf.slice(r1, r2);
        let c = new Array(buf.length).fill(0);
        
        // 3. Autocorrelate
        for (let i = 0; i < buf.length; i++) {
            for (let j = 0; j < buf.length - i; j++) {
                c[i] = c[i] + buf[j] * buf[j + i];
            }
        }

        // 4. Find the first peak
        let d = 0;
        while (c[d] > c[d + 1]) d++;
        
        let maxval = -1;
        let maxpos = -1;
        for (let i = d; i < buf.length; i++) {
            if (c[i] > maxval) {
                maxval = c[i];
                maxpos = i;
            }
        }
        
        let T0 = maxpos;

        // 5. Parabolic interpolation for fine tuning
        let x1 = c[T0 - 1], x2 = c[T0], x3 = c[T0 + 1];
        let a = (x1 + x3 - 2 * x2) / 2;
        let b = (x3 - x1) / 2;
        if (a) T0 = T0 - b / (2 * a);

        return sampleRate / T0;
    }

    noteFromPitch(frequency) {
        const noteNum = 12 * (Math.log(frequency / 440) / Math.log(2));
        return Math.round(noteNum) + 69; // 69 is A4 (440Hz)
    }

    frequencyFromNoteNumber(note) {
        return 440 * Math.pow(2, (note - 69) / 12);
    }

    centsOffFromPitch(frequency, note) {
        return Math.floor(1200 * Math.log(frequency / this.frequencyFromNoteNumber(note)) / Math.log(2));
    }

    updatePitch() {
        if (!this.isPlaying || !this.analyser) return;

        this.analyser.getFloatTimeDomainData(this.buffer);
        const pitch = this.autoCorrelate(this.buffer, this.audioContext.sampleRate);

        if (pitch !== -1 && pitch > 50 && pitch < 2000) {
            const note = this.noteFromPitch(pitch);
            const cents = this.centsOffFromPitch(pitch, note);
            
            // Update UI
            this.noteDisplay.innerText = this.notes[note % 12];
            this.freqValue.innerText = pitch.toFixed(1);
            this.centsValue.innerText = cents;

            // Needle rotation: -50 cents to 50 cents mapped to -45deg to 45deg
            const rotation = Math.max(-45, Math.min(45, (cents * 45) / 50));
            this.tuningNeedle.style.transform = `translateX(-50%) rotate(${rotation}deg)`;
            
            if (Math.abs(cents) <= 3) {
                this.tuningNeedle.classList.add('perfect');
            } else {
                this.tuningNeedle.classList.remove('perfect');
            }
        }

        this.animationId = requestAnimationFrame(() => this.updatePitch());
    }

    playReferenceTone(freq) {
        this.stopReferenceTone(); // Ensure no duplicates
        
        this.oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        this.oscillator.type = 'sine';
        this.oscillator.frequency.value = parseFloat(freq);
        
        // Attack/Release envelope
        gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.5, this.audioContext.currentTime + 0.05);
        
        this.oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        this.oscillator.start();
        
        // Store gainNode to ramp down on release
        this.oscillator.gainNode = gainNode;
    }

    stopReferenceTone() {
        if (this.oscillator) {
            const g = this.oscillator.gainNode;
            if (g && this.audioContext.state === 'running') {
                g.gain.cancelScheduledValues(this.audioContext.currentTime);
                g.gain.setValueAtTime(g.gain.value, this.audioContext.currentTime);
                g.gain.linearRampToValueAtTime(0.001, this.audioContext.currentTime + 0.1);
                this.oscillator.stop(this.audioContext.currentTime + 0.1);
            } else {
                this.oscillator.stop();
            }
            this.oscillator = null;
        }
    }
}

// Instantiate the tuner
const tuner = new PitchDetector();
