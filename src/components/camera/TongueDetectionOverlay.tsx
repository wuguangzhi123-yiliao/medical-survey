import React from 'react';
import { TongueDetectionResult } from '../../utils/tongueDetection';

interface TongueDetectionOverlayProps {
  detection: TongueDetectionResult | null;
  videoRef: React.RefObject<HTMLVideoElement>;
  isVisible: boolean;
}

export const TongueDetectionOverlay: React.FC<TongueDetectionOverlayProps> = ({
  detection,
  videoRef,
  isVisible
}) => {
  if (!isVisible || !detection || !detection.detected || !detection.position || !videoRef.current) {
    return null;
  }

  const video = videoRef.current;
  const videoRect = video.getBoundingClientRect();
  const videoWidth = video.videoWidth;
  const videoHeight = video.videoHeight;

  // 计算缩放比例
  const scaleX = videoRect.width / videoWidth;
  const scaleY = videoRect.height / videoHeight;

  // 将检测位置转换为屏幕坐标
  const detectedPos = detection.position;
  const overlayStyle = {
    position: 'absolute' as const,
    left: `${detectedPos.x * scaleX}px`,
    top: `${detectedPos.y * scaleY}px`,
    width: `${detectedPos.width * scaleX}px`,
    height: `${detectedPos.height * scaleY}px`,
    border: '2px solid #10B981', // 绿色边框
    borderRadius: '8px',
    backgroundColor: 'rgba(16, 185, 129, 0.1)', // 半透明绿色背景
    pointerEvents: 'none' as const,
    zIndex: 10,
    transition: 'all 0.3s ease'
  };

  const confidenceStyle = {
    position: 'absolute' as const,
    top: '-25px',
    left: '0',
    backgroundColor: 'rgba(16, 185, 129, 0.9)',
    color: 'white',
    padding: '2px 6px',
    borderRadius: '4px',
    fontSize: '12px',
    fontWeight: 'bold' as const,
    whiteSpace: 'nowrap' as const
  };

  return (
    <div style={overlayStyle}>
      <div style={confidenceStyle}>
        舌头 {Math.round(detection.confidence * 100)}%
      </div>
      
      {/* 检测质量指示器 */}
      {detection.quality.overall >= 80 && (
        <div
          style={{
            position: 'absolute',
            top: '-8px',
            right: '-8px',
            width: '16px',
            height: '16px',
            backgroundColor: '#10B981',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '10px',
            color: 'white'
          }}
        >
          ✓
        </div>
      )}
    </div>
  );
};

export default TongueDetectionOverlay;
