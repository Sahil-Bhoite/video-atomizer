import { NextResponse } from 'next/server';
import { getAllVideos } from '@/lib/db';

export async function GET() {
    try {
        const videos = await getAllVideos();

        return NextResponse.json({
            success: true,
            videos: videos.map(v => ({
                id: v.id,
                filename: v.filename,
                filepath: v.filepath,
                duration: v.duration,
                status: v.status,
                clip_count: parseInt(v.clip_count) || 0,
                created_at: v.created_at
            }))
        });

    } catch (error) {
        console.error('Get videos error:', error);
        return NextResponse.json({ error: 'Failed to fetch videos' }, { status: 500 });
    }
}
