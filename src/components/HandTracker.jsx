import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Hands, HAND_CONNECTIONS } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils';

// Gesture Types
const GESTURES = {
    NONE: 'none',
    HOVER: 'hover',
    PINCH: 'pinch',
    FIST: 'fist',
    OPEN_PALM: 'open_palm',
    SWIPE_LEFT: 'swipe_left',
    SWIPE_RIGHT: 'swipe_right',
    TWO_FINGER_PINCH: 'two_finger_pinch'
};

const HandTracker = ({ onHandUpdate, onGesture, isCalibrating = false, debug = true }) => {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const [cameraActive, setCameraActive] = useState(false);
    const [cameraError, setCameraError] = useState(null);

    // Gesture history for swipe detection
    const positionHistory = useRef([]);
    const lastGesture = useRef(GESTURES.NONE);
    const gestureHoldTime = useRef(0);

    // Smoothing
    const smoothedPosition = useRef({ x: 0.5, y: 0.5 });
    const SMOOTHING_FACTOR = 0.3;

    // Finger landmark indices
    const LANDMARKS = {
        WRIST: 0,
        THUMB_CMC: 1, THUMB_MCP: 2, THUMB_IP: 3, THUMB_TIP: 4,
        INDEX_MCP: 5, INDEX_PIP: 6, INDEX_DIP: 7, INDEX_TIP: 8,
        MIDDLE_MCP: 9, MIDDLE_PIP: 10, MIDDLE_DIP: 11, MIDDLE_TIP: 12,
        RING_MCP: 13, RING_PIP: 14, RING_DIP: 15, RING_TIP: 16,
        PINKY_MCP: 17, PINKY_PIP: 18, PINKY_DIP: 19, PINKY_TIP: 20
    };

    // Calculate distance between two landmarks
    const getDistance = (p1, p2) => {
        return Math.sqrt(
            Math.pow(p1.x - p2.x, 2) +
            Math.pow(p1.y - p2.y, 2) +
            Math.pow((p1.z || 0) - (p2.z || 0), 2)
        );
    };

    // Check if finger is extended
    const isFingerExtended = (landmarks, fingerTip, fingerPip, fingerMcp) => {
        const tipToMcp = getDistance(landmarks[fingerTip], landmarks[fingerMcp]);
        const pipToMcp = getDistance(landmarks[fingerPip], landmarks[fingerMcp]);
        return tipToMcp > pipToMcp * 1.5;
    };

    // Detect gesture from landmarks
    const detectGesture = useCallback((landmarks) => {
        const thumbTip = landmarks[LANDMARKS.THUMB_TIP];
        const indexTip = landmarks[LANDMARKS.INDEX_TIP];
        const middleTip = landmarks[LANDMARKS.MIDDLE_TIP];

        // Pinch detection (thumb to index)
        const pinchDistance = getDistance(thumbTip, indexTip);
        const isPinching = pinchDistance < 0.06;

        // Two-finger pinch detection (thumb to middle)
        const twoFingerPinchDistance = getDistance(thumbTip, middleTip);
        const isTwoFingerPinch = twoFingerPinchDistance < 0.06 && pinchDistance > 0.08;

        // Extended fingers detection
        const indexExtended = isFingerExtended(landmarks, LANDMARKS.INDEX_TIP, LANDMARKS.INDEX_PIP, LANDMARKS.INDEX_MCP);
        const middleExtended = isFingerExtended(landmarks, LANDMARKS.MIDDLE_TIP, LANDMARKS.MIDDLE_PIP, LANDMARKS.MIDDLE_MCP);
        const ringExtended = isFingerExtended(landmarks, LANDMARKS.RING_TIP, LANDMARKS.RING_PIP, LANDMARKS.RING_MCP);
        const pinkyExtended = isFingerExtended(landmarks, LANDMARKS.PINKY_TIP, LANDMARKS.PINKY_PIP, LANDMARKS.PINKY_MCP);

        const allFingersExtended = indexExtended && middleExtended && ringExtended && pinkyExtended;
        const allFingersClosed = !indexExtended && !middleExtended && !ringExtended && !pinkyExtended;

        // Swipe detection
        const currentPos = { x: indexTip.x, y: indexTip.y, time: Date.now() };
        positionHistory.current.push(currentPos);

        // Keep only last 10 positions
        if (positionHistory.current.length > 10) {
            positionHistory.current.shift();
        }

        let swipeDetected = null;
        if (positionHistory.current.length >= 8) {
            const oldPos = positionHistory.current[0];
            const newPos = positionHistory.current[positionHistory.current.length - 1];
            const deltaX = newPos.x - oldPos.x;
            const deltaTime = newPos.time - oldPos.time;

            if (deltaTime < 400 && Math.abs(deltaX) > 0.25) {
                swipeDetected = deltaX > 0 ? GESTURES.SWIPE_LEFT : GESTURES.SWIPE_RIGHT; // Inverted for mirror
                positionHistory.current = []; // Reset after swipe
            }
        }

        // Determine gesture
        if (swipeDetected) {
            return { gesture: swipeDetected, isPinching: false, isTwoFingerPinch: false, isOpenPalm: false, isFist: false };
        }
        if (isPinching) {
            return { gesture: GESTURES.PINCH, isPinching: true, isTwoFingerPinch: false, isOpenPalm: false, isFist: false };
        }
        if (isTwoFingerPinch) {
            return { gesture: GESTURES.TWO_FINGER_PINCH, isPinching: false, isTwoFingerPinch: true, isOpenPalm: false, isFist: false };
        }
        if (allFingersExtended) {
            return { gesture: GESTURES.OPEN_PALM, isPinching: false, isTwoFingerPinch: false, isOpenPalm: true, isFist: false };
        }
        if (allFingersClosed) {
            return { gesture: GESTURES.FIST, isPinching: false, isTwoFingerPinch: false, isOpenPalm: false, isFist: true };
        }

        return { gesture: GESTURES.HOVER, isPinching: false, isTwoFingerPinch: false, isOpenPalm: false, isFist: false };
    }, []);

    const onResults = useCallback((results) => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw camera feed
        if (debug || isCalibrating) {
            ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
        }

        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            const landmarks = results.multiHandLandmarks[0];

            // Draw landmarks
            if (debug || isCalibrating) {
                drawConnectors(ctx, landmarks, HAND_CONNECTIONS, {
                    color: isCalibrating ? '#FFD700' : '#00FF00',
                    lineWidth: isCalibrating ? 3 : 2
                });
                drawLandmarks(ctx, landmarks, {
                    color: '#FF0000',
                    lineWidth: 1,
                    radius: isCalibrating ? 4 : 2
                });

                // Draw pinch indicator
                const thumbTip = landmarks[4]; // THUMB_TIP
                const indexTip = landmarks[8]; // INDEX_TIP
                const pinchMidX = ((1 - thumbTip.x) + (1 - indexTip.x)) / 2 * canvas.width;
                const pinchMidY = (thumbTip.y + indexTip.y) / 2 * canvas.height;

                const pinchDistance = getDistance(thumbTip, indexTip);
                if (pinchDistance < 0.1) {
                    ctx.beginPath();
                    ctx.arc(pinchMidX, pinchMidY, 15, 0, Math.PI * 2);
                    ctx.fillStyle = pinchDistance < 0.06 ? 'rgba(0, 255, 0, 0.5)' : 'rgba(255, 255, 0, 0.3)';
                    ctx.fill();
                }
            }

            // Detect gesture
            const gestureData = detectGesture(landmarks);

            // Get cursor position from index finger tip
            const indexTip = landmarks[8]; // INDEX_TIP

            // Apply smoothing
            smoothedPosition.current.x = smoothedPosition.current.x * (1 - SMOOTHING_FACTOR) + (1 - indexTip.x) * SMOOTHING_FACTOR;
            smoothedPosition.current.y = smoothedPosition.current.y * (1 - SMOOTHING_FACTOR) + indexTip.y * SMOOTHING_FACTOR;

            // Track gesture changes
            if (gestureData.gesture !== lastGesture.current) {
                if (onGesture) {
                    onGesture(gestureData.gesture, lastGesture.current);
                }
                lastGesture.current = gestureData.gesture;
                gestureHoldTime.current = Date.now();
            }

            onHandUpdate({
                x: smoothedPosition.current.x,
                y: smoothedPosition.current.y,
                rawX: 1 - indexTip.x,
                rawY: indexTip.y,
                isDetected: true,
                ...gestureData,
                gestureHoldDuration: Date.now() - gestureHoldTime.current,
                landmarks: landmarks
            });
        } else {
            positionHistory.current = [];
            onHandUpdate({ isDetected: false, gesture: GESTURES.NONE });
        }

        ctx.restore();
    }, [debug, isCalibrating, detectGesture, onHandUpdate, onGesture]);

    useEffect(() => {
        let hands = null;
        let camera = null;

        const initHands = async () => {
            try {
                hands = new Hands({
                    locateFile: (file) => {
                        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
                    },
                });

                hands.setOptions({
                    maxNumHands: 1,
                    modelComplexity: 1,
                    minDetectionConfidence: 0.6,
                    minTrackingConfidence: 0.6,
                });

                hands.onResults(onResults);

                if (videoRef.current) {
                    camera = new Camera(videoRef.current, {
                        onFrame: async () => {
                            if (videoRef.current && hands) {
                                await hands.send({ image: videoRef.current });
                            }
                        },
                        width: 640,
                        height: 480,
                    });

                    await camera.start();
                    setCameraActive(true);
                    setCameraError(null);
                }
            } catch (err) {
                console.error("Camera/MediaPipe error:", err);
                setCameraError(err.message || 'Failed to initialize camera');
            }
        };

        initHands();

        return () => {
            if (camera) camera.stop();
            if (hands) hands.close();
        };
    }, [onResults]);

    return (
        <div className="relative overflow-hidden rounded-xl bg-black/50 border border-white/10 shadow-lg">
            <video
                ref={videoRef}
                className="hidden"
                playsInline
                muted
            />
            <canvas
                ref={canvasRef}
                width={320}
                height={240}
                className="w-full h-auto object-cover"
                style={{ transform: 'scaleX(-1)' }}
            />

            {/* Status Overlay */}
            {!cameraActive && !cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 gap-3">
                    <div className="w-8 h-8 border-3 border-t-transparent border-purple-500 rounded-full animate-spin" style={{ borderWidth: '3px' }}></div>
                    <span className="text-white/70 text-sm">Initializing Camera...</span>
                </div>
            )}

            {cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 gap-3 p-4 text-center">
                    <span className="text-red-400 text-2xl">📷</span>
                    <span className="text-red-400 text-sm font-semibold">Camera Error</span>
                    <span className="text-white/50 text-xs">{cameraError}</span>
                </div>
            )}

            {/* Calibration Mode Indicator */}
            {isCalibrating && cameraActive && (
                <div className="absolute top-2 left-2 right-2">
                    <div className="bg-yellow-500/90 text-black text-xs font-bold px-3 py-1.5 rounded-full text-center">
                        ✋ Calibrating - Hold your hand steady
                    </div>
                </div>
            )}
        </div>
    );
};

export default HandTracker;
export { GESTURES };
