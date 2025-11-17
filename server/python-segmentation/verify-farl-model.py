"""
验证 FARL 模型是否正确配置
"""
import os
import sys

def verify_model():
    """验证模型文件"""
    print("="*60)
    print("  FARL 模型配置验证")
    print("="*60)
    print()
    
    # 检查模型目录
    models_dir = os.path.join(os.path.dirname(__file__), 'models')
    print(f"📁 模型目录: {models_dir}")
    print(f"   存在: {'✅' if os.path.exists(models_dir) else '❌'}")
    print()
    
    # 检查 FARL 模型文件
    farl_model = os.path.join(models_dir, 'face_parsing.farl.celebm.main_ema_181500_jit.pt')
    print(f"📦 FARL 模型: {farl_model}")
    
    if os.path.exists(farl_model):
        size_mb = os.path.getsize(farl_model) / 1024 / 1024
        print(f"   存在: ✅")
        print(f"   大小: {size_mb:.1f} MB")
        
        if size_mb > 600:
            print(f"   状态: ✅ 正常")
        else:
            print(f"   状态: ⚠️ 文件可能不完整")
    else:
        print(f"   存在: ❌")
        print(f"   状态: ❌ 文件未找到")
    
    print()
    print("="*60)
    
    # 检查 FARL 依赖
    print()
    print("📚 检查 FARL 依赖:")
    try:
        import facer
        print("   ✅ facer 已安装")
    except ImportError:
        print("   ❌ facer 未安装")
        print("      请运行: pip install git+https://github.com/FacePerceiver/facer.git@main")
    
    try:
        import timm
        print("   ✅ timm 已安装")
    except ImportError:
        print("   ❌ timm 未安装")
    
    try:
        import torch
        print("   ✅ torch 已安装")
    except ImportError:
        print("   ❌ torch 未安装")
    
    print()
    print("="*60)
    
    # 总结
    if os.path.exists(farl_model):
        print()
        print("✅ FARL 模型配置正确！")
        print("🚀 可以运行: start-unified.bat")
    else:
        print()
        print("❌ FARL 模型未找到！")
        print("📥 请将模型文件放置到本目录 models 下：")
        print(f"   目标路径: {farl_model}")
        print("   若需下载，请参考: https://github.com/FacePerceiver/facer/releases/tag/models-v1")

if __name__ == '__main__':
    verify_model()
    input("\n按 Enter 键退出...")

