import { NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { createVideo } from '@/lib/db';

export async function POST(request) {
    try {
        const formData = await request.formData();
        const file = formData.get('video');

        if (!file) {
            return NextResponse.json({ error: 'No video file provided' }, { status: 400 });
        }

        // Validate file type
        const validTypes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo'];
        if (!validTypes.includes(file.type)) {
            return NextResponse.json({ error: 'Invalid file type. Supported: MP4, WebM, MOV, AVI' }, { status: 400 });
        }

        // Validate file size (max 500MB)
        const maxSize = 500 * 1024 * 1024;
        if (file.size > maxSize) {
            return NextResponse.json({ error: 'File too large. Maximum size: 500MB' }, { status: 400 });
        }

        // Create unique filename
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);

        const fileExtension = path.extname(file.name) || '.mp4';
        const uniqueFilename = `${uuidv4()}${fileExtension}`;
        const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
        const filepath = path.join(uploadsDir, uniqueFilename);

        // Ensure uploads directory exists
        await mkdir(uploadsDir, { recursive: true });

        // Write file to disk
        await writeFile(filepath, buffer);
        console.log(`Video uploaded: ${filepath}`);

        // Save to database
        const relativePath = `/uploads/${uniqueFilename}`;
        const video = await createVideo(file.name, relativePath);

        return NextResponse.json({
            success: true,
            video: {
                id: video.id,
                filename: video.filename,
                filepath: video.filepath,
                status: video.status
            }
        });

    } catch (error) {
        console.error('Upload error:', error);
        return NextResponse.json({ error: 'Failed to upload video' }, { status: 500 });
    }
}
