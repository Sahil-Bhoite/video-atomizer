import { NextResponse } from 'next/server';
import path from 'path';
import { getVideoDuration, extractClip, convertToVertical, extractAudio } from '@/lib/ffmpeg';
import { transcribeAudio, detectMoments, createMockTranscript } from '@/lib/gemini';
import fs from 'fs';

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const topN = parseInt(searchParams.get('top') || '3');
    const useRealTranscript = searchParams.get('real') !== 'false';

    const results = { steps: [], topN, useRealTranscript };

    try {
        const testVideo = path.join(process.cwd(), 'public', 'uploads', 'test-video.mp4');
        const audioPath = path.join(process.cwd(), 'public', 'uploads', 'test-audio.mp3');
        const outputDir = path.join(process.cwd(), 'public', 'uploads', 'clips', 'viral');

        // Step 1: Check fi
        results.steps.push('Checking video file...');
        if (!fs.existsSync(testVideo)) {
            throw new Error('Test video not found. Copy a video to public/uploads/test-video.mp4');
        }
        results.steps.push('Video file found!');

        // Step 2: Get duration
        results.steps.push('Getting video duration...');
        const duration = await getVideoDuration(testVideo);
        results.steps.push(`Duration: ${duration}s (${Math.floor(duration / 60)} min)`);
        results.duration = duration;

        let segments, transcript;

        if (useRealTranscript) {
            results.steps.push('Extracting audio...');
            await extractAudio(testVideo, audioPath, 300);
            results.steps.push('Audio extracted (first 5 min)');

            results.steps.push('Transcribing with Gemini AI...');
            const transcriptionResult = await transcribeAudio(audioPath);
            segments = transcriptionResult.segments;
            transcript = transcriptionResult.transcript;

            results.steps.push(`Transcription: ${segments.length} segments`);
            results.summary = transcriptionResult.summary;

            if (fs.existsSync(audioPath)) fs.unlinkSync(audioPath);
        } else {
            segments = createMockTranscript(duration);
            transcript = segments.map(s => `[${s.start}s] ${s.text}`).join('\n');
        }

        results.segmentCount = segments.length;

        // AI ranking
        results.steps.push(`AI ranking top ${topN} viral moments...`);
        const moments = await detectMoments(transcript, segments, topN);

        results.steps.push(`Found ${moments.length} moments:`);
        moments.forEach(m => {
            results.steps.push(`  #${m.rank} "${m.title}" [${m.virality_score}/10]`);
        });
        results.moments = moments;

        // Create output directory
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        // Create clips (no captions - clean clips)
        results.steps.push(`Creating ${moments.length} clean clips...`);
        const clips = [];

        for (const moment of moments) {
            const clipId = `clip${moment.rank}-${Date.now()}`;
            const horizontalPath = path.join(outputDir, `${clipId}_h.mp4`);
            const verticalPath = path.join(outputDir, `${clipId}_v.mp4`);

            results.steps.push(`  Creating #${moment.rank}: ${moment.start_time}s-${moment.end_time}s`);

            // Extract clip
            await extractClip(testVideo, moment.start_time, moment.end_time, horizontalPath);

            // Convert to vertical
            await convertToVertical(horizontalPath, verticalPath);

            results.steps.push(`    Done!`);

            clips.push({
                rank: moment.rank,
                title: moment.title,
                score: moment.virality_score,
                reason: moment.reason,
                times: `${moment.start_time}s - ${moment.end_time}s`,
                horizontal: `/uploads/clips/viral/${clipId}_h.mp4`,
                vertical: `/uploads/clips/viral/${clipId}_v.mp4`
            });
        }

        results.steps.push('All clips created!');
        results.success = true;
        results.clips = clips;
        results.message = 'Clips ready! Horizontal (16:9) for YouTube, Vertical (9:16) for TikTok/Reels.';

        return NextResponse.json(results);

    } catch (error) {
        results.success = false;
        results.error = error.message;
        return NextResponse.json(results, { status: 500 });
    }
}
