import ffmpeg from 'fluent-ffmpeg';
import path from 'path';
import fs from 'fs';

/**
 * Get video duration in seconds
 * @param {string} videoPath - Path to video file
 * @returns {Promise<number>} Duration in seconds
 */
export function getVideoDuration(videoPath) {
    return new Promise((resolve, reject) => {
        ffmpeg.ffprobe(videoPath, (err, metadata) => {
            if (err) {
                reject(err);
                return;
            }
            resolve(Math.floor(metadata.format.duration));
        });
    });
}

/**
 * Extract a clip from video (horizontal 16:9)
 * @param {string} inputPath - Source video path
 * @param {number} startTime - Start time in seconds
 * @param {number} endTime - End time in seconds
 * @param {string} outputPath - Output file path
 * @returns {Promise<string>} Output file path
 */
export function extractClip(inputPath, startTime, endTime, outputPath) {
    return new Promise((resolve, reject) => {
        const duration = endTime - startTime;

        ffmpeg(inputPath)
            .setStartTime(startTime)
            .setDuration(duration)
            .outputOptions([
                '-c:v libx264',
                '-c:a aac',
                '-preset fast',
                '-crf 23'
            ])
            .output(outputPath)
            .on('end', () => {
                console.log(`Clip extracted: ${outputPath}`);
                resolve(outputPath);
            })
            .on('error', (err) => {
                console.error(`Error extracting clip: ${err.message}`);
                reject(err);
            })
            .run();
    });
}

/**
 * Convert horizontal video to vertical (9:16)
 * Crops from center and scales to 1080x1920
 * @param {string} inputPath - Horizontal video path
 * @param {string} outputPath - Output vertical video path
 * @returns {Promise<string>} Output file path
 */
export function convertToVertical(inputPath, outputPath) {
    return new Promise((resolve, reject) => {
        ffmpeg(inputPath)
            .outputOptions([
                '-vf', 'crop=ih*9/16:ih,scale=1080:1920',
                '-c:v libx264',
                '-c:a aac',
                '-preset fast',
                '-crf 23'
            ])
            .output(outputPath)
            .on('end', () => {
                console.log(`Vertical video created: ${outputPath}`);
                resolve(outputPath);
            })
            .on('error', (err) => {
                console.error(`Error converting to vertical: ${err.message}`);
                reject(err);
            })
            .run();
    });
}

/**
 * Burn captions/subtitles into video
 * @param {string} inputPath - Input video path
 * @param {string} srtPath - SRT subtitles file path
 * @param {string} outputPath - Output video with captions
 * @returns {Promise<string>} Output file path
 */
export function burnCaptions(inputPath, srtPath, outputPath) {
    return new Promise((resolve, reject) => {
        // Escape colon and backslash for ffmpeg subtitles filter
        const escapedSrtPath = srtPath.replace(/\\/g, '/').replace(/:/g, '\\:');

        ffmpeg(inputPath)
            .outputOptions([
                '-vf', `subtitles='${escapedSrtPath}':force_style='FontSize=24,FontName=Arial,PrimaryColour=&HFFFFFF,OutlineColour=&H000000,Outline=2'`,
                '-c:v libx264',
                '-c:a copy',
                '-preset fast'
            ])
            .output(outputPath)
            .on('end', () => {
                console.log(`Captions burned: ${outputPath}`);
                resolve(outputPath);
            })
            .on('error', (err) => {
                console.error(`Error burning captions: ${err.message}`);
                reject(err);
            })
            .run();
    });
}

/**
 * Extract audio from video for transcription
 * @param {string} videoPath - Input video path
 * @param {string} audioPath - Output audio path (mp3)
 * @param {number} maxDuration - Max duration in seconds (default: 300 = 5 min)
 * @returns {Promise<string>} Audio file path
 */
export function extractAudio(videoPath, audioPath, maxDuration = 300) {
    return new Promise((resolve, reject) => {
        let cmd = ffmpeg(videoPath)
            .noVideo()
            .audioCodec('libmp3lame')
            .audioBitrate('64k'); // Lower bitrate for smaller file

        // Limit duration if specified
        if (maxDuration > 0) {
            cmd = cmd.duration(maxDuration);
        }

        cmd.output(audioPath)
            .on('end', () => {
                console.log(`Audio extracted: ${audioPath} (max ${maxDuration}s)`);
                resolve(audioPath);
            })
            .on('error', (err) => {
                console.error(`Error extracting audio: ${err.message}`);
                reject(err);
            })
            .run();
    });
}

/**
 * Generate thumbnail from video
 * @param {string} videoPath - Input video path
 * @param {string} outputPath - Output thumbnail path
 * @param {number} timestamp - Timestamp in seconds for thumbnail
 * @returns {Promise<string>} Thumbnail path
 */
export function generateThumbnail(videoPath, outputPath, timestamp = 1) {
    return new Promise((resolve, reject) => {
        ffmpeg(videoPath)
            .screenshots({
                timestamps: [timestamp],
                filename: path.basename(outputPath),
                folder: path.dirname(outputPath),
                size: '640x360'
            })
            .on('end', () => {
                console.log(`Thumbnail generated: ${outputPath}`);
                resolve(outputPath);
            })
            .on('error', (err) => {
                console.error(`Error generating thumbnail: ${err.message}`);
                reject(err);
            });
    });
}

/**
 * Process a single clip: extract, convert to vertical, and optionally add captions
 * @param {string} inputVideo - Source video path
 * @param {Object} moment - Moment object with start_time, end_time
 * @param {string} outputDir - Output directory for clips
 * @param {string} clipId - Unique clip identifier
 * @param {string} srtContent - Optional SRT content for captions
 * @returns {Promise<Object>} Object with horizontal_path, vertical_path
 */
export async function processClip(inputVideo, moment, outputDir, clipId, srtContent = null) {
    // Ensure output directory exists
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    const horizontalPath = path.join(outputDir, `${clipId}_horizontal.mp4`);
    const verticalPath = path.join(outputDir, `${clipId}_vertical.mp4`);

    // Extract horizontal clip
    await extractClip(inputVideo, moment.start_time, moment.end_time, horizontalPath);

    // Convert to vertical
    await convertToVertical(horizontalPath, verticalPath);

    // Optionally burn captions
    if (srtContent) {
        const srtPath = path.join(outputDir, `${clipId}.srt`);
        fs.writeFileSync(srtPath, srtContent);

        const captionedPath = path.join(outputDir, `${clipId}_captioned.mp4`);
        await burnCaptions(horizontalPath, srtPath, captionedPath);
    }

    return {
        horizontal_path: horizontalPath.replace('public/', '/'),
        vertical_path: verticalPath.replace('public/', '/')
    };
}

export default {
    getVideoDuration,
    extractClip,
    convertToVertical,
    burnCaptions,
    extractAudio,
    generateThumbnail,
    processClip
};
