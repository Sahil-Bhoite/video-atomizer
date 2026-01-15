import { GoogleGenAI } from '@google/genai';
import fs from 'fs';
import path from 'path';

// Initialize Gemini client
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Model to use
const MODEL_NAME = 'gemini-2.0-flash';

/**
 * Transcribe audio file using Gemini with WORD-LEVEL timing
 * YouTube-style accurate timestamps for captions
 * @param {string} audioPath - Path to audio file (mp3, wav, etc.)
 * @returns {Object} Object with full transcript and precisely-timed segments
 */
export async function transcribeAudio(audioPath) {
    console.log(`Transcribing audio: ${audioPath}`);

    // Read audio file as base64
    const audioBuffer = fs.readFileSync(audioPath);
    const audioBase64 = audioBuffer.toString('base64');

    // Determine MIME type
    const ext = path.extname(audioPath).toLowerCase();
    const mimeTypes = {
        '.mp3': 'audio/mp3',
        '.wav': 'audio/wav',
        '.m4a': 'audio/m4a',
        '.ogg': 'audio/ogg',
        '.flac': 'audio/flac',
    };
    const mimeType = mimeTypes[ext] || 'audio/mp3';

    // WORD-LEVEL TIMESTAMP PROMPT (like YouTube auto-captions)
    const prompt = `You are a professional subtitle generator creating PERFECTLY TIMED captions for social media videos.

CRITICAL TASK: Transcribe this audio with PRECISE word-level timing. Every caption MUST appear exactly when the words are spoken.

TIMING RULES (EXTREMELY IMPORTANT):
1. Each segment should be 2-4 seconds MAX (shorter is better)
2. Each segment should contain 4-8 words MAX
3. Timestamps MUST be PRECISE to when words are actually spoken
4. If someone speaks fast, use shorter segments
5. Pauses between speech = new segment

OUTPUT FORMAT - Return JSON:
{
  "segments": [
    {"start": 0.0, "end": 1.8, "text": "Hello everyone"},
    {"start": 1.8, "end": 3.2, "text": "how are you today"},
    {"start": 4.5, "end": 6.1, "text": "Let me tell you something"}
  ],
  "summary": "Brief summary"
}

QUALITY CHECKS:
- Start time = EXACT moment first word is spoken
- End time = EXACT moment last word finishes
- Use decimal seconds (e.g., 2.5, 10.3)
- Include [laughter], [music] etc. as separate segments
- If someone says "Oh my god I can't believe it" in 2 seconds, that's ONE segment
- If there's a 0.5+ second pause, START A NEW SEGMENT

Listen carefully and match timing EXACTLY to speech. This is for social media where sync is critical.

Return ONLY valid JSON.`;

    try {
        const response = await ai.models.generateContent({
            model: MODEL_NAME,
            contents: [
                {
                    role: 'user',
                    parts: [
                        { text: prompt },
                        {
                            inlineData: {
                                mimeType: mimeType,
                                data: audioBase64
                            }
                        }
                    ]
                }
            ]
        });

        const text = response.text;

        // Extract JSON from response
        let jsonStr = text;
        if (text.includes('```json')) {
            jsonStr = text.split('```json')[1].split('```')[0];
        } else if (text.includes('```')) {
            jsonStr = text.split('```')[1].split('```')[0];
        }

        // Try to parse JSON, with repair attempts for common issues
        let parsed;
        try {
            parsed = JSON.parse(jsonStr.trim());
        } catch (parseError) {
            console.log('JSON parse failed, attempting repair...');

            // Common fixes for malformed JSON
            let repaired = jsonStr.trim();

            // Fix trailing commas
            repaired = repaired.replace(/,\s*}/g, '}').replace(/,\s*]/g, ']');

            // Fix unquoted keys
            repaired = repaired.replace(/(\{|\,)\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":');

            // Try to extract just the segments array if whole JSON fails
            try {
                parsed = JSON.parse(repaired);
            } catch (e) {
                // Last resort: extract segments manually
                const segmentsMatch = repaired.match(/"segments"\s*:\s*\[([\s\S]*?)\]/);
                if (segmentsMatch) {
                    try {
                        const segments = JSON.parse('[' + segmentsMatch[1] + ']');
                        parsed = { segments, summary: 'Transcription completed' };
                    } catch (e2) {
                        throw new Error('Could not parse transcription response');
                    }
                } else {
                    throw new Error('Could not parse transcription response');
                }
            }
        }

        // Create full transcript from segments
        const fullTranscript = parsed.segments
            .map(s => `[${formatTimestamp(s.start)}] ${s.text}`)
            .join('\n');

        console.log(`Transcription complete: ${parsed.segments.length} segments`);

        return {
            segments: parsed.segments,
            transcript: fullTranscript,
            summary: parsed.summary || 'Transcription completed'
        };
    } catch (error) {
        console.error('Transcription error:', error);
        throw new Error(`Failed to transcribe audio: ${error.message}`);
    }
}

function formatTimestamp(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * Analyze transcript and detect key moments with ranking
 * @param {string} transcript - Full transcript text
 * @param {Array} segments - Timestamped segments [{start, end, text}]
 * @param {number} topN - Number of top moments to return (default 3)
 * @returns {Array} Ranked key moments with timestamps and scores
 */
export async function detectMoments(transcript, segments, topN = 3) {
    const prompt = `You are a viral video content analyst. Analyze this transcript and identify the TOP ${topN + 2} KEY MOMENTS that would make the most engaging, shareable short clips.

TRANSCRIPT:
${transcript}

TIMESTAMPED SEGMENTS:
${JSON.stringify(segments, null, 2)}

For each key moment, provide:
1. A catchy, viral-worthy title (max 60 chars)
2. A brief description (max 150 chars)  
3. The exact start_time and end_time in seconds (clips should be 30-90 seconds each)
4. A VIRALITY SCORE from 1-10 (10 = extremely viral potential)
5. Why this moment would go viral

RANKING CRITERIA (score 1-10):
- Emotional impact (surprise, humor, inspiration)
- Shareability (would people share this?)
- Hook strength (grabs attention in first 3 seconds)
- Standalone value (makes sense without context)
- Quotable/memorable content

IMPORTANT: 
- Rank moments from HIGHEST to LOWEST virality score
- Be strict with scoring - only give 9-10 for truly exceptional moments
- Each clip should be self-contained
- Focus on: emotional peaks, plot twists, funny moments, key insights, controversial takes

Respond in this exact JSON format:
{
  "moments": [
    {
      "rank": 1,
      "title": "Catchy Viral Title",
      "description": "Brief description",
      "start_time": 45,
      "end_time": 105,
      "virality_score": 9,
      "reason": "Why this would go viral"
    }
  ]
}`;

    try {
        const response = await ai.models.generateContent({
            model: MODEL_NAME,
            contents: prompt,
        });

        const text = response.text;

        // Extract JSON from response
        let jsonStr = text;
        if (text.includes('```json')) {
            jsonStr = text.split('```json')[1].split('```')[0];
        } else if (text.includes('```')) {
            jsonStr = text.split('```')[1].split('```')[0];
        }

        const parsed = JSON.parse(jsonStr.trim());

        // Sort by virality score (highest first) and take top N
        const sorted = parsed.moments
            .sort((a, b) => (b.virality_score || 0) - (a.virality_score || 0))
            .slice(0, topN);

        // Re-assign ranks after sorting
        sorted.forEach((m, i) => m.rank = i + 1);

        console.log(`Detected ${parsed.moments.length} moments, returning top ${sorted.length}`);
        return sorted;
    } catch (error) {
        console.error('Error detecting moments:', error);
        throw new Error(`Failed to detect moments: ${error.message}`);
    }
}

/**
 * Generate captions/subtitles from transcript segments
 * Now uses precise word-level timing directly from Gemini
 */
export function generateSRT(segments, startTime, endTime) {
    const clipSegments = segments.filter(
        seg => seg.end >= startTime && seg.start <= endTime
    );

    let srt = '';
    let counter = 1;

    for (const seg of clipSegments) {
        // Adjust times relative to clip start (precise decimals)
        const relStart = Math.max(0, seg.start - startTime);
        const relEnd = Math.min(endTime - startTime, seg.end - startTime);

        // Skip if segment is too short or has no content
        if (relEnd - relStart < 0.1 || !seg.text.trim()) continue;

        srt += `${counter}\n`;
        srt += `${formatSRTTime(relStart)} --> ${formatSRTTime(relEnd)}\n`;
        srt += `${seg.text.trim()}\n\n`;
        counter++;
    }

    return srt;
}

function formatSRTTime(seconds) {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 1000);
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

/**
 * Create mock transcript (fallback if transcription fails)
 */
export function createMockTranscript(duration) {
    const segments = [];
    const segmentDuration = 30;

    for (let i = 0; i < duration; i += segmentDuration) {
        segments.push({
            start: i,
            end: Math.min(i + segmentDuration, duration),
            text: `Content from ${Math.floor(i / 60)}:${String(i % 60).padStart(2, '0')} to ${Math.floor(Math.min(i + segmentDuration, duration) / 60)}:${String(Math.min(i + segmentDuration, duration) % 60).padStart(2, '0')}`
        });
    }

    return segments;
}

export default { transcribeAudio, detectMoments, generateSRT, createMockTranscript };
