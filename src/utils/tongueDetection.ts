/**
 * 舌头检测工具类
 * 实现基于计算机视觉的舌头识别和质量评估
 */

export interface TongueDetectionResult {
  detected: boolean;
  confidence: number;
  position: {
    x: number;
    y: number;
    width: number;
    height: number;
  } | null;
  quality: {
    clarity: number;      // 清晰度 0-100
    position: number;     // 位置准确性 0-100
    size: number;         // 大小适中性 0-100
    lighting: number;     // 光照质量 0-100
    overall: number;      // 综合质量 0-100
  };
  suggestions: string[];  // 改进建议
}

export interface DetectionConfig {
  minConfidence: number;
  autoCapture: boolean;
  qualityThreshold: number;
  detectionInterval: number;
}

export class TongueDetector {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private config: DetectionConfig;
  private isDetecting: boolean = false;
  private lastDetection: TongueDetectionResult | null = null;

  constructor(config: Partial<DetectionConfig> = {}) {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d')!;
    this.config = {
      minConfidence: 0.05,  // 大幅降低置信度阈值（5%），更容易检测
      autoCapture: true,
      qualityThreshold: 40, // 大幅降低质量阈值
      detectionInterval: 100,
      ...config
    };
  }

  /**
   * 开始检测
   */
  startDetection(): void {
    this.isDetecting = true;
  }

  /**
   * 停止检测
   */
  stopDetection(): void {
    this.isDetecting = false;
  }

  /**
   * 分析视频帧并检测舌头
   */
  async detectTongue(
    video: HTMLVideoElement,
    targetArea?: { x: number; y: number; width: number; height: number }
  ): Promise<TongueDetectionResult> {
    if (!this.isDetecting) {
      return this.createEmptyResult();
    }

    try {
      // 设置画布尺寸
      this.canvas.width = video.videoWidth;
      this.canvas.height = video.videoHeight;

      // 绘制当前帧
      this.ctx.drawImage(video, 0, 0);

      // 获取图像数据
      const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);

      // 执行检测分析
      const result = await this.analyzeFrame(imageData, targetArea);
      
      this.lastDetection = result;
      return result;

    } catch (error) {
      console.error('舌头检测错误:', error);
      return this.createEmptyResult();
    }
  }

  /**
   * 分析图像帧
   */
  private async analyzeFrame(
    imageData: ImageData,
    targetArea?: { x: number; y: number; width: number; height: number }
  ): Promise<TongueDetectionResult> {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;

    // 定义检测区域（如果没有指定则使用中央区域）
    const area = targetArea || {
      x: Math.floor(width * 0.3),
      y: Math.floor(height * 0.3),
      width: Math.floor(width * 0.4),
      height: Math.floor(height * 0.4)
    };

    // 基础检测算法
    const detection = this.performBasicDetection(data, width, height, area);
    
    // 质量评估
    const quality = this.assessQuality(data, width, height, area, detection);

    // 生成建议
    const suggestions = this.generateSuggestions(quality);

    return {
      detected: detection.confidence > this.config.minConfidence,
      confidence: detection.confidence,
      position: detection.position,
      quality,
      suggestions
    };
  }

  /**
   * 执行基础检测算法
   */
  private performBasicDetection(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    area: { x: number; y: number; width: number; height: number }
  ) {
    let pinkPixels = 0;
    let totalPixels = 0;
    let centerX = 0;
    let centerY = 0;
    let minX = area.x + area.width;
    let maxX = area.x;
    let minY = area.y + area.height;
    let maxY = area.y;

    // 扫描检测区域
    for (let y = area.y; y < area.y + area.height; y++) {
      for (let x = area.x; x < area.x + area.width; x++) {
        const index = (y * width + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];

        totalPixels++;

        // 检测粉红色/红色像素（舌头特征色）
        if (this.isPinkishColor(r, g, b)) {
          pinkPixels++;
          centerX += x;
          centerY += y;
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
    }

    const confidence = pinkPixels / totalPixels;

    // 调试信息
    console.log('🔍 舌头检测分析:', {
      pinkPixels,
      totalPixels,
      confidence: Math.round(confidence * 100) + '%',
      minConfidence: Math.round(this.config.minConfidence * 100) + '%',
      area: `${area.width}x${area.height}`,
      detected: confidence > this.config.minConfidence
    });

    if (pinkPixels > 0) {
      centerX /= pinkPixels;
      centerY /= pinkPixels;
    }

    const position = pinkPixels > 0 ? {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY
    } : null;

    // 备用检测：如果粉红色像素太少，尝试检测任何肉色像素
    if (confidence < this.config.minConfidence) {
      console.log('🔄 尝试备用检测方法...');
      let fleshPixels = 0;
      let fleshMinX = area.x + area.width;
      let fleshMaxX = area.x;
      let fleshMinY = area.y + area.height;
      let fleshMaxY = area.y;

      // 更宽松的肉色检测
      for (let y = area.y; y < area.y + area.height; y++) {
        for (let x = area.x; x < area.x + area.width; x++) {
          const index = (y * width + x) * 4;
          const r = data[index];
          const g = data[index + 1];
          const b = data[index + 2];

          // 非常宽松的肉色检测
          if (r > 60 && g > 40 && b > 30 && r >= g && r >= b) {
            fleshPixels++;
            fleshMinX = Math.min(fleshMinX, x);
            fleshMaxX = Math.max(fleshMaxX, x);
            fleshMinY = Math.min(fleshMinY, y);
            fleshMaxY = Math.max(fleshMaxY, y);
          }
        }
      }

      const fleshConfidence = fleshPixels / totalPixels;
      console.log('🔍 备用检测结果:', {
        fleshPixels,
        fleshConfidence: Math.round(fleshConfidence * 100) + '%'
      });

      if (fleshConfidence > 0.02) { // 只需要2%的肉色像素
        return {
          confidence: Math.max(confidence, fleshConfidence),
          position: fleshPixels > 0 ? {
            x: fleshMinX,
            y: fleshMinY,
            width: fleshMaxX - fleshMinX,
            height: fleshMaxY - fleshMinY
          } : position
        };
      }
    }

    return { confidence, position };
  }

  /**
   * 判断是否为舌头颜色（大幅放宽检测条件）
   */
  private isPinkishColor(r: number, g: number, b: number): boolean {
    // 方案1：经典粉红色/红色舌头
    const isPinkRed = (
      r > 80 && r > g && r > b &&   // 红色分量较高（大幅降低阈值）
      g > 40 && g < r * 0.95 &&     // 绿色分量适中（进一步放宽）
      b > 30 && b < r * 0.9 &&      // 蓝色分量较低（进一步放宽）
      (r - g) > 5 &&                // 红绿差值（大幅降低）
      (r - b) > 10                  // 红蓝差值（大幅降低）
    );

    // 方案2：亮度较高的肉色
    const isFleshTone = (
      r > 120 && g > 100 && b > 80 &&
      r > g && g > b &&
      (r - b) > 15
    );

    // 方案3：偏白的舌头（舌苔较厚）
    const isPaleTongue = (
      r > 140 && g > 130 && b > 120 &&
      r >= g && g >= b &&
      (r + g + b) > 400 &&          // 总亮度较高
      Math.abs(r - g) < 30          // 颜色差异不大
    );

    // 方案4：偏暗的舌头
    const isDarkTongue = (
      r > 60 && r > g && r > b &&
      g > 30 && b > 20 &&
      (r - g) > 3 && (r - b) > 8
    );

    // 方案5：任何偏红的像素
    const isReddish = (
      r > 70 && r > g && r > b &&
      (r - Math.max(g, b)) > 5
    );

    return isPinkRed || isFleshTone || isPaleTongue || isDarkTongue || isReddish;
  }

  /**
   * 评估检测质量
   */
  private assessQuality(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    area: { x: number; y: number; width: number; height: number },
    detection: any
  ) {
    // 清晰度评估（基于边缘检测）
    const clarity = this.assessClarity(data, width, height, area);
    
    // 位置评估
    const position = this.assessPosition(detection.position, area);
    
    // 大小评估
    const size = this.assessSize(detection.position, area);
    
    // 光照评估
    const lighting = this.assessLighting(data, width, height, area);

    // 综合评分
    const overall = (clarity + position + size + lighting) / 4;

    return { clarity, position, size, lighting, overall };
  }

  /**
   * 评估清晰度
   */
  private assessClarity(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    area: { x: number; y: number; width: number; height: number }
  ): number {
    // 简单的边缘检测来评估清晰度
    let edgeStrength = 0;
    let pixelCount = 0;

    for (let y = area.y + 1; y < area.y + area.height - 1; y++) {
      for (let x = area.x + 1; x < area.x + area.width - 1; x++) {
        const index = (y * width + x) * 4;
        const current = data[index]; // 使用红色通道
        const right = data[index + 4];
        const bottom = data[(y + 1) * width * 4 + x * 4];
        
        const gradientX = Math.abs(current - right);
        const gradientY = Math.abs(current - bottom);
        edgeStrength += Math.sqrt(gradientX * gradientX + gradientY * gradientY);
        pixelCount++;
      }
    }

    const avgEdgeStrength = edgeStrength / pixelCount;
    return Math.min(100, avgEdgeStrength / 2); // 归一化到0-100
  }

  /**
   * 评估位置准确性
   */
  private assessPosition(
    detectedPos: { x: number; y: number; width: number; height: number } | null,
    targetArea: { x: number; y: number; width: number; height: number }
  ): number {
    if (!detectedPos) return 0;

    const targetCenterX = targetArea.x + targetArea.width / 2;
    const targetCenterY = targetArea.y + targetArea.height / 2;
    const detectedCenterX = detectedPos.x + detectedPos.width / 2;
    const detectedCenterY = detectedPos.y + detectedPos.height / 2;

    const distance = Math.sqrt(
      Math.pow(targetCenterX - detectedCenterX, 2) +
      Math.pow(targetCenterY - detectedCenterY, 2)
    );

    const maxDistance = Math.sqrt(
      Math.pow(targetArea.width / 2, 2) + Math.pow(targetArea.height / 2, 2)
    );

    return Math.max(0, 100 - (distance / maxDistance) * 100);
  }

  /**
   * 评估大小适中性
   */
  private assessSize(
    detectedPos: { x: number; y: number; width: number; height: number } | null,
    targetArea: { x: number; y: number; width: number; height: number }
  ): number {
    if (!detectedPos) return 0;

    const detectedArea = detectedPos.width * detectedPos.height;
    const targetAreaSize = targetArea.width * targetArea.height;
    const ratio = detectedArea / targetAreaSize;

    // 理想比例在0.3-0.7之间
    if (ratio >= 0.3 && ratio <= 0.7) {
      return 100;
    } else if (ratio < 0.3) {
      return (ratio / 0.3) * 100;
    } else {
      return Math.max(0, 100 - ((ratio - 0.7) / 0.3) * 100);
    }
  }

  /**
   * 评估光照质量
   */
  private assessLighting(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    area: { x: number; y: number; width: number; height: number }
  ): number {
    let totalBrightness = 0;
    let pixelCount = 0;

    for (let y = area.y; y < area.y + area.height; y++) {
      for (let x = area.x; x < area.x + area.width; x++) {
        const index = (y * width + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];
        
        // 计算亮度
        const brightness = (r + g + b) / 3;
        totalBrightness += brightness;
        pixelCount++;
      }
    }

    const avgBrightness = totalBrightness / pixelCount;
    
    // 理想亮度在100-200之间
    if (avgBrightness >= 100 && avgBrightness <= 200) {
      return 100;
    } else if (avgBrightness < 100) {
      return (avgBrightness / 100) * 100;
    } else {
      return Math.max(0, 100 - ((avgBrightness - 200) / 55) * 100);
    }
  }

  /**
   * 生成改进建议
   */
  private generateSuggestions(quality: any): string[] {
    const suggestions: string[] = [];

    if (quality.clarity < 60) {
      suggestions.push('请保持手机稳定，避免抖动');
    }
    if (quality.position < 60) {
      suggestions.push('请将舌头移到引导框中央');
    }
    if (quality.size < 60) {
      suggestions.push('请调整与摄像头的距离');
    }
    if (quality.lighting < 60) {
      suggestions.push('请改善光照条件');
    }
    if (quality.overall >= 80) {
      suggestions.push('检测质量良好，可以拍照');
    }

    return suggestions;
  }

  /**
   * 创建空检测结果
   */
  private createEmptyResult(): TongueDetectionResult {
    return {
      detected: false,
      confidence: 0,
      position: null,
      quality: {
        clarity: 0,
        position: 0,
        size: 0,
        lighting: 0,
        overall: 0
      },
      suggestions: ['请将舌头伸出并对准引导框']
    };
  }

  /**
   * 获取最后一次检测结果
   */
  getLastDetection(): TongueDetectionResult | null {
    return this.lastDetection;
  }

  /**
   * 判断是否应该自动拍照
   */
  shouldAutoCapture(): boolean {
    if (!this.config.autoCapture || !this.lastDetection) {
      return false;
    }

    return (
      this.lastDetection.detected &&
      this.lastDetection.confidence > this.config.minConfidence &&
      this.lastDetection.quality.overall > this.config.qualityThreshold
    );
  }

  /**
   * 获取优化的舌头边界框（用于精确截取）
   */
  getOptimizedBoundingBox(
    detection: TongueDetectionResult,
    videoWidth: number,
    videoHeight: number
  ): { x: number; y: number; width: number; height: number } | null {
    if (!detection.detected || !detection.position) {
      return null;
    }

    const pos = detection.position;

    // 计算舌头的中心点
    const centerX = pos.x + pos.width / 2;
    const centerY = pos.y + pos.height / 2;

    // 根据舌头大小动态调整边距
    const baseMargin = Math.min(pos.width, pos.height) * 0.3; // 30%边距
    const minMargin = 15; // 最小边距
    const maxMargin = 50; // 最大边距
    const margin = Math.max(minMargin, Math.min(maxMargin, baseMargin));

    // 确保边界框是正方形或接近正方形（适合舌头拍摄）
    const maxDimension = Math.max(pos.width, pos.height) + margin * 2;
    const finalSize = Math.min(maxDimension, Math.min(videoWidth, videoHeight) * 0.8); // 不超过视频尺寸的80%

    // 计算最终的边界框
    const finalX = Math.max(0, centerX - finalSize / 2);
    const finalY = Math.max(0, centerY - finalSize / 2);
    const finalWidth = Math.min(finalSize, videoWidth - finalX);
    const finalHeight = Math.min(finalSize, videoHeight - finalY);

    return {
      x: Math.round(finalX),
      y: Math.round(finalY),
      width: Math.round(finalWidth),
      height: Math.round(finalHeight)
    };
  }
}
