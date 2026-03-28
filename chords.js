/*
 * AI Prompt Suggestion: "Generate a guitar chord library module storing a dictionary of common major, minor, 7th, and sus chords. Provide an SVG-based rendering function for displaying fretboard diagrams and an AudioContext function to play the chord's notes slightly arpeggiated."
 * Edge Case Handling: 
 *   - Search not matching: Displays a user-friendly "No chords found" message.
 *   - Muted strings (represented as -1): Excluded from the AudioContext playback function to prevent dissonant tones.
 * Improvement Suggestion: Expand the chord dictionary by fetching a comprehensive JSON dataset from an external API, caching it locally to maintain offline capabilities.
 */

class ChordLibrary {
    constructor() {
        this.audioContext = null;
        
        // E2, A2, D3, G3, B3, E4 base frequencies
        this.stringBaseFreqs = [82.41, 110.00, 146.83, 196.00, 246.94, 329.63];

        // Format: [E, A, D, G, B, e]. -1 means muted (X). 0 means open.
        this.database = [
            { name: "C Major", frets: [-1, 3, 2, 0, 1, 0] },
            { name: "C# Minor", frets: [-1, 4, 6, 6, 5, 4] },
            { name: "D Major", frets: [-1, -1, 0, 2, 3, 2] },
            { name: "D Minor", frets: [-1, -1, 0, 2, 3, 1] },
            { name: "E Major", frets: [0, 2, 2, 1, 0, 0] },
            { name: "E Minor", frets: [0, 2, 2, 0, 0, 0] },
            { name: "F Major", frets: [1, 3, 3, 2, 1, 1] },
            { name: "F Minor", frets: [1, 3, 3, 1, 1, 1] },
            { name: "F# Minor", frets: [2, 4, 4, 2, 2, 2] },
            { name: "G Major", frets: [3, 2, 0, 0, 0, 3] },
            { name: "G7", frets: [3, 2, 0, 0, 0, 1] },
            { name: "A Major", frets: [-1, 0, 2, 2, 2, 0] },
            { name: "A Minor", frets: [-1, 0, 2, 2, 1, 0] },
            { name: "B Major", frets: [-1, 2, 4, 4, 4, 2] },
            { name: "B Minor", frets: [-1, 2, 4, 4, 3, 2] },
            { name: "Dsus4", frets: [-1, -1, 0, 2, 3, 3] }
        ];

        this.searchInput = document.getElementById('chord-search');
        this.resultsContainer = document.getElementById('chord-results');

        this.initEventListeners();
        this.renderAll();
    }

    initEventListeners() {
        if (!this.searchInput) return;

        this.searchInput.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase().trim();
            if (query === '') {
                this.renderAll();
            } else {
                const searchTerms = query.split(' ');
                const filtered = this.database.filter(chord => {
                    const chordName = chord.name.toLowerCase();
                    return searchTerms.every(term => chordName.includes(term));
                });
                this.renderResults(filtered);
            }
        });
    }

    renderAll() {
        // Just show a few common chords as suggestions initially if no search
        this.renderResults(this.database.slice(0, 6));
    }

    renderResults(chords) {
        if (!this.resultsContainer) return;
        this.resultsContainer.innerHTML = '';
        
        if (chords.length === 0) {
            this.resultsContainer.innerHTML = '<div class="placeholder-text">No chords found matching your search.</div>';
            return;
        }

        chords.forEach(chord => {
            const card = document.createElement('div');
            card.className = 'chord-card';

            const title = document.createElement('div');
            title.className = 'chord-name';
            title.innerText = chord.name;

            const diagram = document.createElement('div');
            diagram.className = 'chord-diagram';
            diagram.innerHTML = this.generateSVG(chord.frets);

            const playBtn = document.createElement('button');
            playBtn.className = 'chord-play-btn';
            playBtn.innerText = 'Play Reference';
            playBtn.onclick = () => this.playChord(chord.frets);

            card.appendChild(title);
            card.appendChild(diagram);
            card.appendChild(playBtn);
            
            this.resultsContainer.appendChild(card);
        });
    }

    generateSVG(frets) {
        // SVG dimensions
        const width = 140;
        const height = 180;
        const stringSpacing = 20;
        const fretSpacing = 30;
        
        const activeFrets = frets.filter(f => f > 0);
        let minFret = activeFrets.length > 0 ? Math.min(...activeFrets) : 0;
        let maxFret = activeFrets.length > 0 ? Math.max(...activeFrets) : 0;
        
        // Default to first 4 frets if open chord
        let startFret = 1;
        if (maxFret > 4) {
            startFret = minFret;
        }

        let svg = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">`;
        
        const fretboardTop = 30;
        const fretboardLeft = 20;

        // Draw frets (horizontal lines)
        for (let i = 0; i <= 4; i++) {
            const y = fretboardTop + i * fretSpacing;
            const strokeWidth = (i === 0 && startFret === 1) ? 4 : 1; // Nut is thicker
            svg += `<line x1="${fretboardLeft}" y1="${y}" x2="${fretboardLeft + 5 * stringSpacing}" y2="${y}" stroke="#212529" stroke-width="${strokeWidth}"/>`;
        }

        // Draw strings (vertical lines)
        for (let i = 0; i < 6; i++) {
            const x = fretboardLeft + i * stringSpacing;
            svg += `<line x1="${x}" y1="${fretboardTop}" x2="${x}" y2="${fretboardTop + 4 * fretSpacing}" stroke="#212529" stroke-width="1"/>`;
        }

        // Draw Fret Number if shifted
        if (startFret > 1) {
            svg += `<text x="0" y="${fretboardTop + 15}" font-size="12" fill="#6c757d" font-family="sans-serif">${startFret}fr</text>`;
        }

        // Draw markers (fingers, open, muted)
        for (let i = 0; i < 6; i++) {
            const fret = frets[i];
            const x = fretboardLeft + i * stringSpacing;

            if (fret === -1) {
                // Draw X
                svg += `<text x="${x - 4}" y="${fretboardTop - 10}" font-size="12" fill="#fa5252" font-family="sans-serif">X</text>`;
            } else if (fret === 0) {
                // Draw O
                svg += `<circle cx="${x}" cy="${fretboardTop - 12}" r="4" fill="none" stroke="#40c057" stroke-width="1.5"/>`;
            } else {
                // Draw filled circle for finger
                const relativeFret = fret - startFret + 1;
                const y = fretboardTop + (relativeFret - 0.5) * fretSpacing;
                svg += `<circle cx="${x}" cy="${y}" r="6" fill="#212529"/>`;
            }
        }

        svg += `</svg>`;
        return svg;
    }

    playChord(frets) {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }

        // Arpeggiate the chord slightly
        let delay = 0;
        
        for (let i = 0; i < 6; i++) {
            const fret = frets[i];
            if (fret !== -1) {
                // Calculate frequency for this string/fret
                const baseFreq = this.stringBaseFreqs[i];
                const freq = baseFreq * Math.pow(2, fret / 12);
                
                this.playTone(freq, delay);
                delay += 0.05; // 50ms between strings
            }
        }
    }

    playTone(freq, delaySeconds) {
        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();
        
        osc.type = 'sine'; 
        osc.frequency.value = freq;
        
        const startTime = this.audioContext.currentTime + delaySeconds;
        
        // Envelope: quick attack, slow decay
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.3, startTime + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 2.0);
        
        osc.connect(gain);
        gain.connect(this.audioContext.destination);
        
        osc.start(startTime);
        osc.stop(startTime + 2.0);
    }
}

// Instantiate
document.addEventListener('DOMContentLoaded', () => {
    window.chordLibrary = new ChordLibrary();
});
