import json
import numpy as np
import cv2
import sys
from pathlib import Path
from cnocr import CnOcr

# 添加 xm 目录到路径以导入增强模块
sys.path.insert(0, str(Path(__file__).parent.parent / 'xm'))
try:
    from image_enhance import enhance_for_ocr
    IMAGE_ENHANCE_AVAILABLE = True
except ImportError:
    IMAGE_ENHANCE_AVAILABLE = False
    print("⚠️ 图像增强模块未找到，将使用原图")

IMAGE_PATH = r'C:\Users\janha\Downloads\CnOCR-master\CnOCR-master\Weixin Image_20251031102658_17_20dddd8 (1).jpg'
OUTPUT_JSON = 'ocr_output.json'

# OCR配置参数
OCR_CONFIG = {
    'rec_model_name': 'densenet_lite_136-gru',  # 高精度识别模型
    'det_model_name': 'ch_PP-OCRv3_det',        # PaddleOCR v3 检测器
    'rec_image_shape': (32, 320),               # 增加宽度适配长串数字
    'det_more_configs': {
        'det_db_thresh': 0.3,                   # 降低阈值捕获弱文本
        'det_db_box_thresh': 0.5,
        'det_limit_side_len': 1280              # 提高分辨率上限
    }
}

def main():
    # 初始化OCR引擎（优化配置）
    print("[初始化] 正在加载OCR模型...")
    try:
        ocr = CnOcr(**OCR_CONFIG)
        print(f"✓ 使用模型: {OCR_CONFIG['rec_model_name']}")
    except Exception as e:
        print(f"⚠️ 高精度模型加载失败，回退到默认模型: {e}")
        ocr = CnOcr()  # 回退到默认配置
    
    # 图像预处理（可选）
    image_to_process = IMAGE_PATH
    if IMAGE_ENHANCE_AVAILABLE:
        try:
            print("[预处理] 正在增强图像...")
            img = cv2.imread(IMAGE_PATH)
            enhanced = enhance_for_ocr(
                img,
                target_height=64,
                enable_binarization=False  # 医疗标签通常彩色/灰度较好
            )
            # 保存临时增强图像
            temp_path = 'temp_enhanced.png'
            cv2.imwrite(temp_path, enhanced)
            image_to_process = temp_path
            print("✓ 图像增强完成")
        except Exception as e:
            print(f"⚠️ 图像增强失败，使用原图: {e}")
            image_to_process = IMAGE_PATH
    
    # OCR识别
    print("[识别] 正在处理...")
    result = ocr.ocr(image_to_process)
    serializable = []
    for item in result:
        if isinstance(item, dict):
            converted = {}
            for key, value in item.items():
                if hasattr(value, 'tolist'):
                    converted[key] = value.tolist()
                elif hasattr(value, 'item'):
                    converted[key] = value.item()
                else:
                    converted[key] = value
            serializable.append(converted)
        else:
            serializable.append(item)

    with open(OUTPUT_JSON, 'w', encoding='utf-8') as fp:
        json.dump(serializable, fp, ensure_ascii=False, indent=2)

    # 统计识别结果
    total_count = len(serializable)
    low_score_count = sum(1 for e in serializable if isinstance(e, dict) and e.get('score', 1.0) < 0.5)
    avg_score = np.mean([e.get('score', 0) for e in serializable if isinstance(e, dict)]) if serializable else 0
    
    print(f"\n[统计] 共识别 {total_count} 个文本块")
    print(f"  平均置信度: {avg_score:.3f}")
    print(f"  低分(<0.5): {low_score_count} 个")
    print(f"\n[详细结果]")
    
    for idx, entry in enumerate(serializable, 1):
        text = entry.get('text', '')
        score = entry.get('score')
        # 低分标记
        marker = "⚠️" if score and score < 0.5 else "✓"
        print(f"{marker} [{idx:2d}] text={text:30s} | score={score:.3f}" if score else f"  [{idx:2d}] {text}")


if __name__ == '__main__':
    main()
