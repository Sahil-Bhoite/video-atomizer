import { NextResponse } from 'next/server';
import { getVideo, getClipsByVideoId, getTranscript } from '@/lib/db';

export async function GET(request, { params }) {
    try {
        const { videoId } = await params;

        if (!videoId) {
            return NextResponse.json({ error: 'Video ID is required' }, { status: 400 });
        }

        const video = await getVideo(videoId);
        if (!video) {
            return NextResponse.json({ error: 'Video not found' }, { status: 404 });
        }

        const clips = await getClipsByVideoId(videoId);
        const transcript = await getTranscript(videoId);

        return NextResponse.json({
            success: true,
            video: {
                id: video.id,
                filename: video.filename,
                filepath: video.filepath,
                duration: video.duration,
                status: video.status,
                error_message: video.error_message,
                created_at: video.created_at
            },
            clips: clips.map(c => ({
                id: c.id,
                title: c.title,
                description: c.description,
                start_time: c.start_time,
                end_time: c.end_time,
                duration: c.end_time - c.start_time,
                horizontal_path: c.horizontal_path,
                vertical_path: c.vertical_path,
                created_at: c.created_at
            })),
            transcript: transcript ? {
                content: transcript.content,
                segments: transcript.segments
            } : null
        });

    } catch (error) {
        console.error('Get video details error:', error);
        return NextResponse.json({ error: 'Failed to fetch video details' }, { status: 500 });
    }
}
