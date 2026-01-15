'use client';

import { useState, useCallback } from 'react';

export default function VideoUploader({ onUploadComplete }) {
    const [isDragging, setIsDragging] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [error, setError] = useState(null);

    const handleDragOver = useCallback((e) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback((e) => {
        e.preventDefault();
        setIsDragging(false);
    }, []);

    const handleDrop = useCallback((e) => {
        e.preventDefault();
        setIsDragging(false);
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFile(files[0]);
        }
    }, []);

    const handleFileSelect = (e) => {
        const files = e.target.files;
        if (files.length > 0) {
            handleFile(files[0]);
        }
    };

    const handleFile = async (file) => {
        const validTypes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo'];
        if (!validTypes.includes(file.type)) {
            setError('Invalid file type. Please upload MP4, WebM, MOV, or AVI.');
            return;
        }

        if (file.size > 500 * 1024 * 1024) {
            setError('File too large. Maximum size is 500MB.');
            return;
        }

        setError(null);
        setIsUploading(true);
        setUploadProgress(0);

        try {
            const formData = new FormData();
            formData.append('video', file);

            const progressInterval = setInterval(() => {
                setUploadProgress(prev => Math.min(prev + 10, 90));
            }, 200);

            const response = await fetch('/api/upload', {
                method: 'POST',
                body: formData,
            });

            clearInterval(progressInterval);
            setUploadProgress(100);

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || 'Upload failed');
            }

            const data = await response.json();

            if (onUploadComplete) {
                onUploadComplete(data.video);
            }

        } catch (err) {
            setError(err.message);
        } finally {
            setIsUploading(false);
            setUploadProgress(0);
        }
    };

    return (
        <div className="w-full max-w-xl mx-auto">
            <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`
          relative border border-dashed rounded-xl p-16 text-center transition-all duration-200 cursor-pointer
          ${isDragging
                        ? 'border-[#d4a574] bg-[#d4a574]/5'
                        : 'border-[#333] hover:border-[#444] bg-[#141414]'}
        `}
            >
                <input
                    type="file"
                    accept="video/*"
                    onChange={handleFileSelect}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    disabled={isUploading}
                />

                <div className="space-y-4">
                    {/* Icon */}
                    <div className="w-12 h-12 mx-auto rounded-full bg-[#1a1a1a] border border-[#262626] flex items-center justify-center">
                        <svg className="w-5 h-5 text-[#737373]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                        </svg>
                    </div>

                    {/* Text */}
                    <div>
                        <h3 className="text-base font-medium mb-1">
                            {isUploading ? 'Uploading...' : 'Drop your video here'}
                        </h3>
                        <p className="text-sm text-[#737373]">
                            or click to browse
                        </p>
                        <p className="text-xs text-[#525252] mt-2">
                            MP4, WebM, MOV, AVI up to 500MB
                        </p>
                    </div>

                    {/* Progress bar */}
                    {isUploading && (
                        <div className="w-full max-w-xs mx-auto pt-2">
                            <div className="h-1 bg-[#262626] rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-[#d4a574] transition-all duration-300"
                                    style={{ width: `${uploadProgress}%` }}
                                />
                            </div>
                            <p className="text-xs text-[#737373] mt-2">{uploadProgress}%</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Error message */}
            {error && (
                <div className="mt-4 p-4 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">
                    {error}
                </div>
            )}
        </div>
    );
}
