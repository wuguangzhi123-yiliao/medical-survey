import React from 'react';
import { TongueDetectionResult } from '../../utils/tongueDetection';

interface TongueDetectionStatusProps {
  detection: TongueDetectionResult | null;
  isDetecting: boolean;
  autoCapture: boolean;
  onToggleAutoCapture: () => void;
}

export const TongueDetectionStatus: React.FC<TongueDetectionStatusProps> = ({
  detection,
  isDetecting,
  autoCapture,
  onToggleAutoCapture
}) => {
  const getStatusColor = () => {
    if (!detection || !detection.detected) return 'text-red-400';
    if (detection.quality.overall >= 80) return 'text-green-400';
    if (detection.quality.overall >= 60) return 'text-yellow-400';
    return 'text-orange-400';
  };

  const getStatusText = () => {
    if (!isDetecting) return '检测已停止';
    if (!detection) return '正在初始化...';
    if (!detection.detected) return '未检测到舌头';
    if (detection.quality.overall >= 80) return '检测质量优秀';
    if (detection.quality.overall >= 60) return '检测质量良好';
    return '检测质量一般';
  };

  const getConfidenceBar = () => {
    const confidence = detection?.confidence || 0;
    const width = Math.round(confidence * 100);
    const color = confidence > 0.7 ? 'bg-green-500' : confidence > 0.4 ? 'bg-yellow-500' : 'bg-red-500';
    
    return (
      <div className="w-full bg-gray-700 rounded-full h-2">
        <div 
          className={`h-2 rounded-full transition-all duration-300 ${color}`}
          style={{ width: `${width}%` }}
        />
      </div>
    );
  };

  const getQualityIndicators = () => {
    if (!detection) return null;

    const indicators = [
      { label: '清晰度', value: detection.quality.clarity, icon: '🔍' },
      { label: '位置', value: detection.quality.position, icon: '🎯' },
      { label: '大小', value: detection.quality.size, icon: '📏' },
      { label: '光照', value: detection.quality.lighting, icon: '💡' }
    ];

    return (
      <div className="grid grid-cols-2 gap-2 mt-3">
        {indicators.map((indicator, index) => (
          <div key={index} className="flex items-center space-x-2">
            <span className="text-sm">{indicator.icon}</span>
            <div className="flex-1">
              <div className="flex justify-between text-xs text-gray-300 mb-1">
                <span>{indicator.label}</span>
                <span>{Math.round(indicator.value)}%</span>
              </div>
              <div className="w-full bg-gray-700 rounded-full h-1">
                <div 
                  className={`h-1 rounded-full transition-all duration-300 ${
                    indicator.value >= 80 ? 'bg-green-500' :
                    indicator.value >= 60 ? 'bg-yellow-500' :
                    indicator.value >= 40 ? 'bg-orange-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${indicator.value}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="absolute top-4 left-4 right-4 p-4 text-white">
      {/* 简化的检测状态头部 */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center space-x-2">
          <div className={`w-2 h-2 rounded-full ${isDetecting ? 'bg-green-400 animate-pulse' : 'bg-gray-400'}`} />
          <span className="text-xs font-medium text-white/90">智能检测</span>
        </div>

        {/* 自动拍照开关 */}
        <button
          onClick={onToggleAutoCapture}
          className={`px-2 py-1 rounded-full text-xs font-medium transition-colors backdrop-blur-sm ${
            autoCapture
              ? 'bg-blue-500/80 text-white'
              : 'bg-gray-500/60 text-gray-200'
          }`}
        >
          {autoCapture ? '🤖 自动' : '📷 手动'}
        </button>
      </div>

      {/* 简化的检测状态 */}
      {detection && detection.detected && (
        <div className="mb-2">
          <div className="flex items-center justify-between mb-1">
            <span className={`text-xs font-medium ${getStatusColor()}`}>
              {getStatusText()}
            </span>
            <span className="text-xs text-white/70">
              {Math.round((detection.confidence || 0) * 100)}%
            </span>
          </div>
          <div className="w-full bg-white/20 rounded-full h-1">
            <div
              className={`h-1 rounded-full transition-all duration-300 ${
                (detection.confidence || 0) > 0.7 ? 'bg-green-400' :
                (detection.confidence || 0) > 0.4 ? 'bg-yellow-400' : 'bg-red-400'
              }`}
              style={{ width: `${Math.round((detection.confidence || 0) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* 简化的质量指标 */}
      {detection && detection.detected && detection.quality.overall >= 60 && (
        <div className="mb-2">
          <div className="flex items-center space-x-2">
            <span className="text-xs text-white/70">质量:</span>
            <span className={`text-xs font-medium ${
              detection.quality.overall >= 80 ? 'text-green-400' :
              detection.quality.overall >= 60 ? 'text-yellow-400' : 'text-orange-400'
            }`}>
              {Math.round(detection.quality.overall)}分
            </span>
          </div>
        </div>
      )}

      {/* 简化的建议提示 */}
      {detection && detection.suggestions.length > 0 && detection.quality.overall < 80 && (
        <div className="mb-2">
          <div className="text-xs text-white/80 flex items-center space-x-1">
            <span>💡</span>
            <span>{detection.suggestions[0]}</span>
          </div>
        </div>
      )}

      {/* 调试信息：显示检测状态 */}
      {isDetecting && (
        <div className="text-xs text-white/60">
          {detection ? (
            detection.detected ?
              `✅ 检测中 (${Math.round((detection.confidence || 0) * 100)}%)` :
              '🔍 搜索舌头...'
          ) : '⏳ 初始化...'}
        </div>
      )}

      {/* 自动拍照提示 */}
      {autoCapture && detection && detection.quality.overall >= 80 && (
        <div className="flex items-center space-x-2 text-green-400">
          <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
          <span className="text-xs font-medium">准备拍照...</span>
        </div>
      )}
    </div>
  );
};

export default TongueDetectionStatus;
