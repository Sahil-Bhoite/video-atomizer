'use client';

import { useState } from 'react';

export default function ClipCard({ clip }) {
    const [activeFormat, setActiveFormat] = useState('horizontal');

    const formatDuration = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${String(secs).padStart(2, '0')}`;
    };

    const currentPath = activeFormat === 'horizontal' ? clip.horizontal_path : clip.vertical_path;

    return (
        <div className="card overflow-hidden hover-lift">
            {/* Video Preview */}
            <div className="relative aspect-video bg-[#0a0a0a]">
                {currentPath ? (
                    <video
                        src={currentPath}
                        className="w-full h-full object-cover"
                        controls
                        preload="metadata"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#525252] text-sm">
                        No preview available
                    </div>
                )}

                {/* Duration badge */}
                <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/80 rounded text-xs text-white font-medium">
                    {formatDuration(clip.duration || (clip.end_time - clip.start_time))}
                </div>
            </div>

            {/* Content */}
            <div className="p-4 space-y-3">
                {/* Title */}
                <h4 className="font-medium text-sm line-clamp-2">
                    {clip.title}
                </h4>

                {/* Description */}
                {clip.description && (
                    <p className="text-xs text-[#737373] line-clamp-2">
                        {clip.description}
                    </p>
                )}

                {/* Time range */}
                <p className="text-xs text-[#525252]">
                    {formatDuration(clip.start_time)} - {formatDuration(clip.end_time)}
                </p>

                {/* Format Toggle */}
                <div className="flex gap-2 pt-1">
                    <button
                        onClick={() => setActiveFormat('horizontal')}
                        className={`flex-1 py-2 px-3 rounded text-xs font-medium transition-all ${activeFormat === 'horizontal'
                                ? 'bg-[#d4a574] text-black'
                                : 'bg-[#1a1a1a] text-[#737373] hover:bg-[#262626]'
                            }`}
                    >
                        16:9
                    </button>
                    <button
                        onClick={() => setActiveFormat('vertical')}
                        className={`flex-1 py-2 px-3 rounded text-xs font-medium transition-all ${activeFormat === 'vertical'
                                ? 'bg-[#d4a574] text-black'
                                : 'bg-[#1a1a1a] text-[#737373] hover:bg-[#262626]'
                            }`}
                    >
                        9:16
                    </button>
                </div>

                {/* Download button */}
                <div className="pt-1">
                    {clip.horizontal_path && (
                        <a
                            href={currentPath}
                            download
                            className="block w-full py-2 px-3 bg-[#1a1a1a] border border-[#262626] text-center text-xs font-medium rounded hover:border-[#333] transition-all"
                        >
                            Download
                        </a>
                    )}
                </div>
            </div>
        </div>
    );
}
