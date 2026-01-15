'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import VideoUploader from '@/components/VideoUploader';
import ProcessingStatus from '@/components/ProcessingStatus';

export default function Home() {
  const router = useRouter();
  const [uploadedVideo, setUploadedVideo] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleUploadComplete = async (video) => {
    setUploadedVideo(video);
    setIsProcessing(true);

    try {
      await fetch(`/api/process/${video.id}`, { method: 'POST' });
    } catch (error) {
      console.error('Failed to start processing:', error);
    }
  };

  const handleProcessingComplete = () => {
    if (uploadedVideo) {
      router.push(`/video/${uploadedVideo.id}`);
    }
  };

  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-[#0a0a0a]/90 backdrop-blur-sm border-b border-[#1a1a1a]">
        <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
          <Link href="/" className="text-xl font-semibold tracking-tight">
            VideoAtomizer
          </Link>
          <Link
            href="/dashboard"
            className="btn-secondary text-sm"
          >
            Dashboard
          </Link>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="pt-40 pb-24 px-6">
        <div className="max-w-3xl mx-auto text-center space-y-8">
          {/* Hero Text */}
          <div className="space-y-5">
            <p className="text-[#d4a574] text-sm font-medium uppercase tracking-widest">
              AI-Powered Video Tool
            </p>
            <h1 className="text-4xl md:text-5xl font-semibold leading-tight tracking-tight">
              Transform long videos into
              <br />
              <span className="text-[#d4a574]">shareable clips</span>
            </h1>
            <p className="text-lg text-[#737373] max-w-xl mx-auto leading-relaxed">
              Upload your video. Our AI identifies the best moments and
              exports them in both horizontal and vertical formats.
            </p>
          </div>

          {/* Features */}
          <div className="flex flex-wrap justify-center gap-8 text-sm text-[#737373] pt-4">
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-[#d4a574]"></div>
              <span>AI Detection</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-[#d4a574]"></div>
              <span>16:9 + 9:16 Export</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-[#d4a574]"></div>
              <span>Fast Processing</span>
            </div>
          </div>

          {/* Upload or Processing */}
          <div className="pt-10">
            {!uploadedVideo && (
              <VideoUploader onUploadComplete={handleUploadComplete} />
            )}

            {uploadedVideo && isProcessing && (
              <ProcessingStatus
                videoId={uploadedVideo.id}
                onComplete={handleProcessingComplete}
              />
            )}
          </div>

          {/* How it works */}
          {!uploadedVideo && (
            <div className="pt-20">
              <h2 className="text-sm font-medium uppercase tracking-widest text-[#737373] mb-10">
                How It Works
              </h2>
              <div className="grid md:grid-cols-4 gap-6">
                {[
                  { step: '01', title: 'Upload', desc: 'Drop your long-form video' },
                  { step: '02', title: 'Transcribe', desc: 'AI generates transcript' },
                  { step: '03', title: 'Detect', desc: 'Find key moments' },
                  { step: '04', title: 'Export', desc: 'Get clips in all formats' },
                ].map((item, i) => (
                  <div key={i} className="card p-6 text-left hover-lift">
                    <span className="text-xs text-[#d4a574] font-medium">{item.step}</span>
                    <h3 className="font-medium mt-3 mb-2">{item.title}</h3>
                    <p className="text-sm text-[#737373]">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

