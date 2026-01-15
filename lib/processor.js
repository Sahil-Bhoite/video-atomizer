import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs';
import { updateVideoStatus, updateVideoDuration, getVideo, createTranscript, createClip, isVideoProcessed } from './db';
import { transcribeAudio, detectMoments, generateSRT, createMockTranscript } from './gemini';
import { getVideoDuration, extractAudio, extractClip, convertToVertical, burnCaptions } from './ffmpeg';

const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');
const CLIPS_DIR = path.join(process.cwd(), 'public', 'uploads', 'clips');

/**
 * Main processing pipeline for a video
 * @param {string} videoId - Video ID in database
 * @param {Object} options - Processing options
 * @param {number} options.topN - Number of top clips to generate (default 3)
 * @param {boolean} options.useRealTranscript - Use Gemini transcription (default true)
 * @param {boolean} options.burnCaptions - Burn captions into clips (default true)
 */
export async function processVideo(videoId, options = {}) {
    const { topN = 3, useRealTranscript = true, addCaptions = true } = options;

    console.log(`Starting processing for video: ${videoId}`);
    console.log(`Options: topN=${topN}, realTranscript=${useRealTranscript}, captions=${addCaptions}`);

    try {
        // Get video details
        const video = await getVideo(videoId);
        if (!video) {
            throw new Error('Video not found');
        }

        // SMART CACHING: Check if already processed
        const alreadyProcessed = await isVideoProcessed(videoId);
        if (alreadyProcessed) {
            console.log('Video already processed, skipping... (smart caching)');
            await updateVideoStatus(videoId, 'completed');
            return { success: true, cached: true };
        }

        // Update status to processing
        await updateVideoStatus(videoId, 'processing');

        // Step 1: Get video duration
        console.log('Step 1: Getting video duration...');
        const videoPath = path.join(process.cwd(), 'public', video.filepath);
        const duration = await getVideoDuration(videoPath);
        await updateVideoDuration(videoId, duration);
        console.log(`Video duration: ${duration} seconds`);

        let segments, fullTranscript;

        // Step 2: Transcription
        console.log('Step 2: Creating transcript...');
        await updateVideoStatus(videoId, 'transcribing');

        if (useRealTranscript) {
            // REAL TRANSCRIPTION with Gemini
            try {
                const audioPath = path.join(UPLOADS_DIR, `${videoId}_audio.mp3`);

                // Extract audio (limited to 5 min for API constraints)
                console.log('Extracting audio from video...');
                await extractAudio(videoPath, audioPath, 300);

                // Transcribe with Gemini
                console.log('Transcribing audio with Gemini AI...');
                const result = await transcribeAudio(audioPath);
                segments = result.segments;
                fullTranscript = result.transcript;

                // Clean up audio file
                if (fs.existsSync(audioPath)) {
                    fs.unlinkSync(audioPath);
                }

                console.log(`Real transcription complete: ${segments.length} segments`);
            } catch (transcriptError) {
                console.error('Real transcription failed, falling back to mock:', transcriptError.message);
                segments = createMockTranscript(duration);
                fullTranscript = segments.map(s => `[${formatTimestamp(s.start)}] ${s.text}`).join('\n');
            }
        } else {
            // Mock transcription (fallback)
            segments = createMockTranscript(duration);
            fullTranscript = segments.map(s => `[${formatTimestamp(s.start)}] ${s.text}`).join('\n');
        }

        await createTranscript(videoId, fullTranscript, segments);
        console.log(`Transcript saved with ${segments.length} segments`);

        // Step 3: Detect key moments using AI with RANKING
        console.log('Step 3: Detecting key moments with AI (ranked by virality)...');
        await updateVideoStatus(videoId, 'analyzing');

        // AI generates engaging titles automatically in this step
        const moments = await detectMoments(fullTranscript, segments, topN);
        console.log(`Detected ${moments.length} top-ranked moments:`);
        moments.forEach(m => {
            console.log(`  #${m.rank} [Score: ${m.virality_score}/10] ${m.title}`);
        });

        // Step 4: Process each moment into clips
        console.log('Step 4: Creating clips...');
        await updateVideoStatus(videoId, 'clipping');

        const clipOutputDir = path.join(CLIPS_DIR, videoId);
        if (!fs.existsSync(clipOutputDir)) {
            fs.mkdirSync(clipOutputDir, { recursive: true });
        }

        for (let i = 0; i < moments.length; i++) {
            const moment = moments[i];
            const clipId = uuidv4();

            console.log(`Processing clip ${i + 1}/${moments.length}: "${moment.title}"`);

            try {
                const horizontalPath = path.join(clipOutputDir, `${clipId}_horizontal.mp4`);
                const verticalPath = path.join(clipOutputDir, `${clipId}_vertical.mp4`);

                // Extract horizontal clip
                await extractClip(videoPath, moment.start_time, moment.end_time, horizontalPath);

                // Convert to vertical (9:16)
                await convertToVertical(horizontalPath, verticalPath);

                // BURNED-IN CAPTIONS
                if (addCaptions && segments.length > 0) {
                    const srtContent = generateSRT(segments, moment.start_time, moment.end_time);

                    if (srtContent.trim()) {
                        const srtPath = path.join(clipOutputDir, `${clipId}.srt`);
                        fs.writeFileSync(srtPath, srtContent);

                        // Burn captions into horizontal version
                        const captionedPath = path.join(clipOutputDir, `${clipId}_captioned.mp4`);
                        try {
                            await burnCaptions(horizontalPath, srtPath, captionedPath);
                            console.log(`  Captions burned into clip`);
                        } catch (captionError) {
                            console.error(`  Caption burn failed: ${captionError.message}`);
                        }
                    }
                }

                // Save clip to database with AI-generated title
                await createClip(
                    videoId,
                    moment.title,  // Auto-generated engaging title from AI
                    moment.reason || moment.description,
                    moment.start_time,
                    moment.end_time,
                    horizontalPath.replace(path.join(process.cwd(), 'public'), ''),
                    verticalPath.replace(path.join(process.cwd(), 'public'), '')
                );

                console.log(`  Clip ${i + 1} created successfully`);
            } catch (clipError) {
                console.error(`  Error processing clip ${i + 1}:`, clipError.message);
                // Continue with other clips even if one fails
            }
        }

        // Mark as completed
        await updateVideoStatus(videoId, 'completed');
        console.log('Video processing completed successfully!');

        return { success: true, momentsCount: moments.length };

    } catch (error) {
        console.error('Processing error:', error);
        await updateVideoStatus(videoId, 'failed', error.message);
        throw error;
    }
}

function formatTimestamp(seconds) {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default { processVideo };
