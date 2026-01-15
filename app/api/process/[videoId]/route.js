import { NextResponse } from 'next/server';
import { processVideo } from '@/lib/processor';
import { getVideo } from '@/lib/db';

export async function POST(request, { params }) {
    try {
        const { videoId } = await params;

        if (!videoId) {
            return NextResponse.json({ error: 'Video ID is required' }, { status: 400 });
        }

        // Check if video exists
        const video = await getVideo(videoId);
        if (!video) {
            return NextResponse.json({ error: 'Video not found' }, { status: 404 });
        }

        // Start processing (async, returns immediately)
        // In production, you'd use a queue like Bull or similar
        processVideo(videoId)
            .then(result => console.log('Processing completed:', result))
            .catch(err => console.error('Processing failed:', err));

        return NextResponse.json({
            success: true,
            message: 'Processing started',
            videoId: videoId
        });

    } catch (error) {
        console.error('Process endpoint error:', error);
        return NextResponse.json({ error: 'Failed to start processing' }, { status: 500 });
    }
}

export async function GET(request, { params }) {
    try {
        const { videoId } = await params;

        const video = await getVideo(videoId);
        if (!video) {
            return NextResponse.json({ error: 'Video not found' }, { status: 404 });
        }

        return NextResponse.json({
            id: video.id,
            status: video.status,
            error_message: video.error_message
        });

    } catch (error) {
        console.error('Status check error:', error);
        return NextResponse.json({ error: 'Failed to get status' }, { status: 500 });
    }
}
