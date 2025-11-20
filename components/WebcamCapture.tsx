import React, { useRef, useState, useCallback } from 'react';
import { Camera, RefreshCcw } from 'lucide-react';

interface WebcamCaptureProps {
  onCapture: (imageSrc: string) => void;
}

const WebcamCapture: React.FC<WebcamCaptureProps> = ({ onCapture }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user' } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsStreaming(true);
        setError(null);
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      setError("Tidak dapat mengakses kamera. Pastikan izin diberikan.");
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      const tracks = stream.getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
      setIsStreaming(false);
    }
  }, []);

  const capture = useCallback(() => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      if (context) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageSrc = canvas.toDataURL('image/jpeg');
        onCapture(imageSrc);
        stopCamera(); // Stop after capture
      }
    }
  }, [onCapture, stopCamera]);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  if (error) {
    return (
      <div className="p-4 bg-red-50 text-red-600 rounded-lg text-sm text-center">
        {error}
        <button onClick={startCamera} className="block mt-2 mx-auto underline">Coba Lagi</button>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col items-center space-y-4">
      {!isStreaming ? (
         <button
         onClick={startCamera}
         className="flex items-center justify-center space-x-2 w-full py-8 border-2 border-dashed border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
       >
         <Camera className="w-8 h-8 text-slate-400" />
         <span className="text-slate-500 font-medium">Buka Kamera</span>
       </button>
      ) : (
        <div className="relative w-full rounded-lg overflow-hidden bg-black aspect-video">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
          <button
            onClick={capture}
            className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-white rounded-full p-4 shadow-lg hover:scale-105 transition-transform"
            title="Ambil Foto"
          >
            <div className="w-6 h-6 rounded-full bg-red-500 border-2 border-white"></div>
          </button>
          <button 
            onClick={stopCamera}
            className="absolute top-2 right-2 bg-black/50 text-white p-2 rounded-full"
          >
            <RefreshCcw className="w-4 h-4" />
          </button>
        </div>
      )}
      
      {/* Hidden canvas for processing */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};

export default WebcamCapture;
