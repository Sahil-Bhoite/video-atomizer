'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import ClipCard from '@/components/ClipCard';

export default function Dashboard() {
    const [videos, setVideos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedVideo, setSelectedVideo] = useState(null);
    const [clips, setClips] = useState([]);

    useEffect(() => {
        fetchVideos();
    }, []);

    const fetchVideos = async () => {
        try {
            const response = await fetch('/api/videos');
            const data = await response.json();
            if (data.success) {
                setVideos(data.videos);
                if (data.videos.length > 0) {
                    selectVideo(data.videos[0]);
                }
            }
        } catch (error) {
            console.error('Failed to fetch videos:', error);
        } finally {
            setLoading(false);
        }
    };

    const selectVideo = async (video) => {
        setSelectedVideo(video);
        try {
            const response = await fetch(`/api/videos/${video.id}`);
            const data = await response.json();
            if (data.success) {
                setClips(data.clips || []);
            }
        } catch (error) {
            console.error('Failed to fetch clips:', error);
            setClips([]);
        }
    };

    const formatDuration = (seconds) => {
        if (!seconds) return '--:--';
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${String(secs).padStart(2, '0')}`;
    };

    const getStatusStyle = (status) => {
        const styles = {
            pending: 'text-yellow-500',
            processing: 'text-blue-400',
            transcribing: 'text-blue-400',
            analyzing: 'text-blue-400',
            clipping: 'text-blue-400',
            completed: 'text-[#d4a574]',
            failed: 'text-red-400',
        };
        return styles[status] || styles.pending;
    };

    return (
        <div className="min-h-screen">
            {/* Navigation */}
            <nav className="fixed top-0 left-0 right-0 z-50 bg-[#0a0a0a]/90 backdrop-blur-sm border-b border-[#1a1a1a]">
                <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
                    <Link href="/" className="text-xl font-semibold tracking-tight">
                        VideoAtomizer
                    </Link>
                    <Link href="/" className="btn-primary text-sm">
                        New Video
                    </Link>
                </div>
            </nav>

            {/* Main Content */}
            <main className="pt-28 pb-12 px-6">
                <div className="max-w-6xl mx-auto">
                    <h1 className="text-2xl font-semibold mb-8">Your Videos</h1>

                    {loading ? (
                        <div className="flex items-center justify-center h-64">
                            <div className="w-8 h-8 border-2 border-[#262626] border-t-[#d4a574] rounded-full animate-spin"></div>
                        </div>
                    ) : videos.length === 0 ? (
                        <div className="text-center py-20 card">
                            <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-[#1a1a1a] flex items-center justify-center">
                                <svg className="w-8 h-8 text-[#525252]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                </svg>
                            </div>
                            <h2 className="text-lg font-medium mb-2">No videos yet</h2>
                            <p className="text-[#737373] text-sm mb-6">Upload your first video to get started</p>
                            <Link href="/" className="btn-primary inline-block">
                                Upload Video
                            </Link>
                        </div>
                    ) : (
                        <div className="grid lg:grid-cols-4 gap-6">
                            {/* Video List Sidebar */}
                            <div className="lg:col-span-1 space-y-2">
                                <p className="text-xs font-medium uppercase tracking-widest text-[#737373] mb-4">
                                    Videos ({videos.length})
                                </p>
                                {videos.map((video) => (
                                    <button
                                        key={video.id}
                                        onClick={() => selectVideo(video)}
                                        className={`w-full p-4 rounded-lg text-left transition-all ${selectedVideo?.id === video.id
                                                ? 'bg-[#1a1a1a] border border-[#d4a574]/30'
                                                : 'bg-[#141414] border border-[#1a1a1a] hover:border-[#262626]'
                                            }`}
                                    >
                                        <p className="font-medium text-sm truncate mb-2">{video.filename}</p>
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="text-[#737373]">{formatDuration(video.duration)}</span>
                                            <span className={getStatusStyle(video.status)}>{video.status}</span>
                                        </div>
                                        {video.clip_count > 0 && (
                                            <p className="text-xs text-[#525252] mt-2">{video.clip_count} clips</p>
                                        )}
                                    </button>
                                ))}
                            </div>

                            {/* Clips Grid */}
                            <div className="lg:col-span-3">
                                {selectedVideo && (
                                    <>
                                        <div className="flex items-center justify-between mb-6">
                                            <h3 className="font-medium">
                                                {selectedVideo.filename}
                                            </h3>
                                            <Link
                                                href={`/video/${selectedVideo.id}`}
                                                className="text-sm text-[#d4a574] hover:underline"
                                            >
                                                View Details
                                            </Link>
                                        </div>

                                        {clips.length === 0 ? (
                                            <div className="text-center py-16 card">
                                                {selectedVideo.status === 'completed' ? (
                                                    <>
                                                        <p className="text-[#737373]">No clips generated for this video</p>
                                                    </>
                                                ) : (
                                                    <>
                                                        <div className="w-8 h-8 mx-auto border-2 border-[#262626] border-t-[#d4a574] rounded-full animate-spin mb-4"></div>
                                                        <p className="text-[#737373] text-sm">Processing in progress...</p>
                                                    </>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                                                {clips.map((clip) => (
                                                    <ClipCard key={clip.id} clip={clip} />
                                                ))}
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
