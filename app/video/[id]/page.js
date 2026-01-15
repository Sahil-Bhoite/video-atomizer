'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import ClipCard from '@/components/ClipCard';

export default function VideoDetailPage({ params }) {
    const resolvedParams = use(params);
    const videoId = resolvedParams.id;

    const [video, setVideo] = useState(null);
    const [clips, setClips] = useState([]);
    const [transcript, setTranscript] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('clips');

    useEffect(() => {
        fetchVideoDetails();
    }, [videoId]);

    const fetchVideoDetails = async () => {
        try {
            const response = await fetch(`/api/videos/${videoId}`);
            const data = await response.json();
            if (data.success) {
                setVideo(data.video);
                setClips(data.clips || []);
                setTranscript(data.transcript);
            }
        } catch (error) {
            console.error('Failed to fetch video details:', error);
        } finally {
            setLoading(false);
        }
    };

    const formatDuration = (seconds) => {
        if (!seconds) return '--:--';
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${String(secs).padStart(2, '0')}`;
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-[#262626] border-t-[#d4a574] rounded-full animate-spin"></div>
            </div>
        );
    }

    if (!video) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-center">
                    <h1 className="text-xl font-semibold mb-4">Video Not Found</h1>
                    <Link href="/" className="text-[#d4a574] hover:underline text-sm">
                        Go back home
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen">
            {/* Navigation */}
            <nav className="fixed top-0 left-0 right-0 z-50 bg-[#0a0a0a]/90 backdrop-blur-sm border-b border-[#1a1a1a]">
                <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
                    <Link href="/" className="text-xl font-semibold tracking-tight">
                        VideoAtomizer
                    </Link>
                    <div className="flex gap-3">
                        <Link href="/dashboard" className="btn-secondary text-sm">
                            Dashboard
                        </Link>
                        <Link href="/" className="btn-primary text-sm">
                            New Video
                        </Link>
                    </div>
                </div>
            </nav>

            {/* Main Content */}
            <main className="pt-28 pb-12 px-6">
                <div className="max-w-6xl mx-auto">
                    {/* Video Header */}
                    <div className="mb-8">
                        <Link href="/dashboard" className="text-[#737373] hover:text-white text-sm mb-4 inline-block">
                            Back to Dashboard
                        </Link>
                        <div className="flex flex-wrap items-start justify-between gap-6">
                            <div>
                                <h1 className="text-2xl font-semibold mb-3">{video.filename}</h1>
                                <div className="flex flex-wrap gap-6 text-sm text-[#737373]">
                                    <span>Duration: {formatDuration(video.duration)}</span>
                                    <span>Clips: {clips.length}</span>
                                    <span className={video.status === 'completed' ? 'text-[#d4a574]' : 'text-yellow-500'}>
                                        {video.status}
                                    </span>
                                </div>
                            </div>

                            {/* Original Video Preview */}
                            {video.filepath && (
                                <div className="w-full md:w-72 aspect-video rounded-lg overflow-hidden bg-[#141414] border border-[#1a1a1a]">
                                    <video
                                        src={video.filepath}
                                        className="w-full h-full object-cover"
                                        controls
                                        preload="metadata"
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Tabs */}
                    <div className="flex gap-6 mb-6 border-b border-[#1a1a1a]">
                        <button
                            onClick={() => setActiveTab('clips')}
                            className={`pb-4 text-sm font-medium transition-all border-b-2 -mb-px ${activeTab === 'clips'
                                    ? 'border-[#d4a574] text-white'
                                    : 'border-transparent text-[#737373] hover:text-white'
                                }`}
                        >
                            Clips ({clips.length})
                        </button>
                        <button
                            onClick={() => setActiveTab('transcript')}
                            className={`pb-4 text-sm font-medium transition-all border-b-2 -mb-px ${activeTab === 'transcript'
                                    ? 'border-[#d4a574] text-white'
                                    : 'border-transparent text-[#737373] hover:text-white'
                                }`}
                        >
                            Transcript
                        </button>
                    </div>

                    {/* Tab Content */}
                    {activeTab === 'clips' && (
                        <div>
                            {clips.length === 0 ? (
                                <div className="text-center py-16 card">
                                    <p className="text-[#737373]">No clips generated yet</p>
                                </div>
                            ) : (
                                <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                                    {clips.map((clip) => (
                                        <ClipCard key={clip.id} clip={clip} />
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'transcript' && (
                        <div className="card p-6 max-h-[500px] overflow-y-auto">
                            {transcript ? (
                                <pre className="whitespace-pre-wrap text-sm text-[#a3a3a3] font-mono leading-relaxed">
                                    {transcript.content}
                                </pre>
                            ) : (
                                <p className="text-[#737373]">No transcript available</p>
                            )}
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
