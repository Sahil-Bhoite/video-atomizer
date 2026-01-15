# Video Atomizer

AI-powered video atomization tool that transforms long-form videos into short, shareable clips.

## Features

- **Video Upload** - Drag-and-drop upload for MP4, WebM, MOV, AVI (up to 500MB)
- **AI-Powered Transcription** - Uses Gemini to transcribe audio with timestamps
- **Moment Detection** - AI identifies and ranks 3-5 key moments by virality score
- **Automated Clipping** - FFmpeg extracts clips at exact timestamps
- **Multi-Format Export** - Both horizontal (16:9) and vertical (9:16) formats
- **Auto-Generated Titles** - AI creates catchy, viral-worthy titles
- **Dashboard** - View all processed videos and clips
- **Smart Caching** - Avoids re-processing already processed videos

---

## System Architecture

```
Long Video (10-60 min)
        |
        v
+------------------+
|  Video Upload    |
+------------------+
        |
        v
+------------------+
|  Audio Extract   |  <-- FFmpeg extracts audio track
+------------------+
        |
        v
+------------------+
|  Transcription   |  <-- Gemini AI transcribes with timestamps
+------------------+
        |
        v
+------------------+
|  AI Analysis     |  <-- Gemini ranks moments by virality (1-10)
+------------------+
        |
        v
+------------------+
|  FFmpeg Clip     |  <-- Extract clips + convert to 9:16
+------------------+
        |
        v
+------------------+
|  Postgres Store  |  <-- Save metadata to Neon
+------------------+
```

---

## Tech Stack

| Component | Technology |
|-----------|------------|
| Framework | Next.js 16 (App Router) |
| Database | Neon Postgres (Serverless) |
| AI | Google Gemini 2.0 Flash |
| Video Processing | FFmpeg via fluent-ffmpeg |

---

## Setup Instructions

### Prerequisites

1. **Node.js 18+** installed
2. **FFmpeg** installed:
   ```bash
   # macOS
   brew install ffmpeg
   
   # Ubuntu/Debian
   sudo apt install ffmpeg
   
   # Windows
   choco install ffmpeg
   ```

3. **Neon Postgres Database** - https://neon.tech
4. **Gemini API Key** - https://aistudio.google.com/apikey

### Installation

```bash
# Clone the repository
git clone <repo-url>
cd video-atomizer

# Install dependencies
npm install

# Create .env.local
GEMINI_API_KEY=your_gemini_api_key
DATABASE_URL=postgresql://user:pass@host/db?sslmode=require
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Set up database (run in Neon SQL Editor)
# Contents of db/schema.sql

# Run dev server
npm run dev
```

Open http://localhost:3000

---

## Project Structure

```
video-atomizer/
├── app/
│   ├── api/
│   │   ├── upload/          # Video upload endpoint
│   │   ├── process/[id]/    # Processing trigger
│   │   ├── videos/          # Video listing
│   │   └── test/            # Test endpoint
│   ├── dashboard/           # All videos dashboard
│   ├── video/[id]/          # Video detail page
│   └── page.js              # Home/upload page
├── components/
│   ├── VideoUploader.jsx
│   ├── ProcessingStatus.jsx
│   └── ClipCard.jsx
├── lib/
│   ├── db.js                # Database operations
│   ├── gemini.js            # AI integration
│   ├── ffmpeg.js            # Video processing
│   └── processor.js         # Pipeline orchestration
├── db/
│   └── schema.sql           # Postgres schema
└── public/
    └── uploads/             # Uploaded videos & clips
```

---

## AI Usage

### Google Gemini 2.0 Flash

**Used for:**
1. Audio transcription with timestamps
2. Moment detection with virality ranking
3. Title generation

**Why Gemini?**
- Multimodal (audio + text in one API)
- Fast (Flash model)
- Cost-effective
- Strong reasoning for content analysis

**Virality Ranking:**
AI scores each moment 1-10 based on:
- Emotional impact
- Shareability
- Hook strength
- Standalone value

---

## Database Schema

```sql
-- Videos
CREATE TABLE videos (
    id UUID PRIMARY KEY,
    filename VARCHAR(255),
    filepath VARCHAR(500),
    duration INTEGER,
    status VARCHAR(50),
    created_at TIMESTAMP
);

-- Transcripts
CREATE TABLE transcripts (
    id UUID PRIMARY KEY,
    video_id UUID REFERENCES videos(id),
    content TEXT,
    segments JSONB
);

-- Clips
CREATE TABLE clips (
    id UUID PRIMARY KEY,
    video_id UUID REFERENCES videos(id),
    title VARCHAR(255),
    start_time INTEGER,
    end_time INTEGER,
    horizontal_path VARCHAR(500),
    vertical_path VARCHAR(500)
);
```

---

## Trade-offs

| Decision | Reason | Production Alternative |
|----------|--------|----------------------|
| Local storage | Simpler for demo | S3/GCS |
| Sync processing | No job queue needed | Bull/BullMQ |
| 5-min audio limit | Gemini API constraints | File API or chunking |
| In-memory fallback | Easy local dev | Always use Postgres |

---

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/upload` | POST | Upload video |
| `/api/process/[id]` | POST | Start processing |
| `/api/process/[id]` | GET | Check status |
| `/api/videos` | GET | List videos |
| `/api/videos/[id]` | GET | Video details |

---

## License

MIT
