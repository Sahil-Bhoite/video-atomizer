import { neon } from '@neondatabase/serverless';

// In-memory store for development mode
const memoryStore = {
  videos: new Map(),
  transcripts: new Map(),
  clips: new Map(),
};

// Lazy initialize database connection
let sql = null;
let useMemory = false;

function getDb() {
  if (sql) return sql;

  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl || dbUrl === 'postgresql://localhost:5432/video_atomizer' || !dbUrl.includes('@')) {
    console.log('Using in-memory storage (no database configured)');
    useMemory = true;
    return null;
  }

  try {
    sql = neon(dbUrl);
    return sql;
  } catch (e) {
    console.log('Database connection failed, using in-memory storage');
    useMemory = true;
    return null;
  }
}

// Initialize on first call
getDb();

// Video operations
export async function createVideo(filename, filepath) {
  const db = getDb();

  if (useMemory || !db) {
    const id = 'vid-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
    const video = { id, filename, filepath, status: 'pending', duration: null, created_at: new Date() };
    memoryStore.videos.set(id, video);
    console.log(`[Memory] Created video: ${id}`);
    return video;
  }

  const result = await db`
    INSERT INTO videos (filename, filepath, status)
    VALUES (${filename}, ${filepath}, 'pending')
    RETURNING *
  `;
  return result[0];
}

export async function updateVideoStatus(id, status, errorMessage = null) {
  const db = getDb();

  if (useMemory || !db) {
    const video = memoryStore.videos.get(id);
    if (video) {
      video.status = status;
      video.error_message = errorMessage;
      console.log(`[Memory] Updated video ${id} status to: ${status}`);
    }
    return video;
  }

  const result = await db`
    UPDATE videos 
    SET status = ${status}, error_message = ${errorMessage}
    WHERE id = ${id}
    RETURNING *
  `;
  return result[0];
}

export async function updateVideoDuration(id, duration) {
  const db = getDb();

  if (useMemory || !db) {
    const video = memoryStore.videos.get(id);
    if (video) {
      video.duration = duration;
    }
    return video;
  }

  const result = await db`
    UPDATE videos SET duration = ${duration} WHERE id = ${id} RETURNING *
  `;
  return result[0];
}

export async function getVideo(id) {
  const db = getDb();

  if (useMemory || !db) {
    const video = memoryStore.videos.get(id);
    console.log(`[Memory] Getting video ${id}: ${video ? 'found' : 'not found'}`);
    return video || null;
  }

  const result = await db`SELECT * FROM videos WHERE id = ${id}`;
  return result[0];
}

export async function getAllVideos() {
  const db = getDb();

  if (useMemory || !db) {
    const videos = Array.from(memoryStore.videos.values()).map(v => ({
      ...v,
      clip_count: Array.from(memoryStore.clips.values()).filter(c => c.video_id === v.id).length
    }));
    return videos.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  return await db`
    SELECT v.*, 
           COUNT(c.id) as clip_count
    FROM videos v
    LEFT JOIN clips c ON v.id = c.video_id
    GROUP BY v.id
    ORDER BY v.created_at DESC
  `;
}

// Transcript operations
export async function createTranscript(videoId, content, segments) {
  const db = getDb();

  if (useMemory || !db) {
    const id = 'trans-' + Date.now();
    const transcript = { id, video_id: videoId, content, segments, created_at: new Date() };
    memoryStore.transcripts.set(videoId, transcript);
    console.log(`[Memory] Created transcript for video ${videoId}`);
    return transcript;
  }

  const result = await db`
    INSERT INTO transcripts (video_id, content, segments)
    VALUES (${videoId}, ${content}, ${JSON.stringify(segments)})
    RETURNING *
  `;
  return result[0];
}

export async function getTranscript(videoId) {
  const db = getDb();

  if (useMemory || !db) {
    return memoryStore.transcripts.get(videoId) || null;
  }

  const result = await db`
    SELECT * FROM transcripts WHERE video_id = ${videoId}
  `;
  return result[0];
}

// Clip operations
export async function createClip(videoId, title, description, startTime, endTime, horizontalPath, verticalPath) {
  const db = getDb();

  if (useMemory || !db) {
    const id = 'clip-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
    const clip = {
      id,
      video_id: videoId,
      title,
      description,
      start_time: startTime,
      end_time: endTime,
      horizontal_path: horizontalPath,
      vertical_path: verticalPath,
      created_at: new Date()
    };
    memoryStore.clips.set(id, clip);
    console.log(`[Memory] Created clip: ${title}`);
    return clip;
  }

  const result = await db`
    INSERT INTO clips (video_id, title, description, start_time, end_time, horizontal_path, vertical_path)
    VALUES (${videoId}, ${title}, ${description}, ${startTime}, ${endTime}, ${horizontalPath}, ${verticalPath})
    RETURNING *
  `;
  return result[0];
}

export async function getClipsByVideoId(videoId) {
  const db = getDb();

  if (useMemory || !db) {
    return Array.from(memoryStore.clips.values())
      .filter(c => c.video_id === videoId)
      .sort((a, b) => a.start_time - b.start_time);
  }

  return await db`
    SELECT * FROM clips WHERE video_id = ${videoId} ORDER BY start_time ASC
  `;
}

export async function getAllClips() {
  const db = getDb();

  if (useMemory || !db) {
    return Array.from(memoryStore.clips.values())
      .map(c => {
        const video = memoryStore.videos.get(c.video_id);
        return { ...c, video_filename: video?.filename || 'Unknown' };
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  return await db`
    SELECT c.*, v.filename as video_filename
    FROM clips c
    JOIN videos v ON c.video_id = v.id
    ORDER BY c.created_at DESC
  `;
}

// Check if video was already processed (for caching)
export async function isVideoProcessed(videoId) {
  const db = getDb();

  if (useMemory || !db) {
    const clipCount = Array.from(memoryStore.clips.values()).filter(c => c.video_id === videoId).length;
    return clipCount > 0;
  }

  const result = await db`
    SELECT COUNT(*) as count FROM clips WHERE video_id = ${videoId}
  `;
  return parseInt(result[0].count) > 0;
}

export default { createVideo, updateVideoStatus, getVideo, getAllVideos, createTranscript, getTranscript, createClip, getClipsByVideoId, getAllClips, isVideoProcessed };
