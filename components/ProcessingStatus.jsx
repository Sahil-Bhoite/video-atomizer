'use client';

import { useState, useEffect } from 'react';

const STEPS = [
    { id: 'pending', label: 'Queued' },
    { id: 'processing', label: 'Processing' },
    { id: 'transcribing', label: 'Transcribing' },
    { id: 'analyzing', label: 'Analyzing' },
    { id: 'clipping', label: 'Creating Clips' },
    { id: 'completed', label: 'Complete' },
];

export default function ProcessingStatus({ videoId, onComplete }) {
    const [status, setStatus] = useState('pending');
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!videoId) return;

        const checkStatus = async () => {
            try {
                const response = await fetch(`/api/process/${videoId}`);
                const data = await response.json();

                setStatus(data.status);

                if (data.status === 'completed') {
                    if (onComplete) onComplete();
                    return true;
                }

                if (data.status === 'failed') {
                    setError(data.error_message || 'Processing failed');
                    return true;
                }

                return false;
            } catch (err) {
                console.error('Status check error:', err);
                return false;
            }
        };

        const interval = setInterval(async () => {
            const isComplete = await checkStatus();
            if (isComplete) {
                clearInterval(interval);
            }
        }, 2000);

        checkStatus();

        return () => clearInterval(interval);
    }, [videoId, onComplete]);

    const currentStepIndex = STEPS.findIndex(s => s.id === status);

    return (
        <div className="w-full max-w-xl mx-auto p-8 card">
            <h3 className="text-lg font-medium mb-8 text-center">
                Processing Your Video
            </h3>

            {/* Progress Steps */}
            <div className="relative">
                {/* Progress line */}
                <div className="absolute top-3 left-0 right-0 h-px bg-[#262626]">
                    <div
                        className="h-full bg-[#d4a574] transition-all duration-500"
                        style={{ width: `${(currentStepIndex / (STEPS.length - 1)) * 100}%` }}
                    />
                </div>

                {/* Steps */}
                <div className="relative flex justify-between">
                    {STEPS.map((step, index) => {
                        const isActive = index === currentStepIndex;
                        const isComplete = index < currentStepIndex;
                        const isFailed = status === 'failed' && index === currentStepIndex;

                        return (
                            <div key={step.id} className="flex flex-col items-center">
                                <div
                                    className={`
                    w-6 h-6 rounded-full flex items-center justify-center text-xs z-10 transition-all duration-300
                    ${isFailed ? 'bg-red-500' :
                                            isComplete ? 'bg-[#d4a574]' :
                                                isActive ? 'bg-[#d4a574]' :
                                                    'bg-[#262626]'}
                  `}
                                >
                                    {isComplete && (
                                        <svg className="w-3 h-3 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                    )}
                                </div>
                                <span className={`
                  mt-3 text-xs font-medium
                  ${isActive || isComplete ? 'text-white' : 'text-[#525252]'}
                `}>
                                    {step.label}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Status message */}
            <div className="mt-10 text-center">
                {status === 'completed' ? (
                    <p className="text-[#d4a574] font-medium">
                        Your clips are ready
                    </p>
                ) : status === 'failed' ? (
                    <p className="text-red-400 text-sm">
                        {error || 'Something went wrong. Please try again.'}
                    </p>
                ) : (
                    <p className="text-[#737373] text-sm">
                        This may take a few minutes...
                    </p>
                )}
            </div>
        </div>
    );
}
