"""
精准图像分割微服务 - 统一版本
- 舌头分割: 远程 API (http://192.168.1.27:7504)
- 人脸分割: FaRL (CVPR 2022) 高精度人脸分割
"""
import os
import warnings
warnings.filterwarnings('ignore', category=FutureWarning, module='timm')
warnings.filterwarnings('ignore', category=UserWarning, module='torchvision')

from flask import (
    Flask,
    request,
    send_file,
    send_from_directory,
    jsonify,
    Response,
    render_template,
    redirect,
    url_for,
    flash,
    session
)  
from flask_cors import CORS
from PIL import Image
import io
import json
import sys
import logging
import re
import sys
import tempfile
import subprocess
import threading
import time
import atexit
import requests
import pymongo
from pymongo import ReturnDocument
from datetime import datetime, timedelta
from uuid import uuid4
from bson.objectid import ObjectId
import numpy as np
from pathlib import Path
from typing import Dict, Any, Optional
from werkzeug.utils import secure_filename

# 可选导入：OpenCV 和 PyTorch（仅用于人脸分割功能）
try:
    import cv2
    CV2_AVAILABLE = True
except ImportError:
    CV2_AVAILABLE = False
    logging.warning("⚠️ OpenCV 未安装，图像处理功能受限")

try:
    import torch
    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False
    logging.warning("⚠️ PyTorch 未安装，深度学习功能不可用")

if TORCH_AVAILABLE:
    try:
        import torchvision
        from torchvision.models import mobilenetv2
        if not hasattr(mobilenetv2, 'ConvBNActivation'):
            import torch.nn as nn

            class ConvBNActivation(nn.Sequential):
                def __init__(self, in_planes, out_planes, kernel_size=3, stride=1,
                             groups=1, norm_layer=None, activation_layer=None, dilation=1):
                    if norm_layer is None:
                        norm_layer = nn.BatchNorm2d
                    if activation_layer is None:
                        activation_layer = nn.ReLU6
                    padding = ((kernel_size - 1) // 2) * dilation
                    super().__init__(
                        nn.Conv2d(
                            in_planes, out_planes, kernel_size, stride,
                            padding, dilation=dilation, groups=groups, bias=False
                        ),
                        norm_layer(out_planes),
                        activation_layer(inplace=True)
                    )

            mobilenetv2.ConvBNActivation = ConvBNActivation
            sys.modules.setdefault('torchvision.models.mobilenetv2', mobilenetv2)
            setattr(sys.modules['torchvision.models.mobilenetv2'], 'ConvBNActivation', ConvBNActivation)
    except Exception as compat_err:
        logging.warning(f"⚠️ torchvision 兼容性补丁应用失败: {compat_err}")

# FARL 导入（人脸分割功能 - 可选）
FARL_AVAILABLE = False
if TORCH_AVAILABLE:
    try:
        import facer
        import functools
        from facer.transform import (
            get_face_align_matrix,
            make_inverted_tanh_warp_grid, 
            make_tanh_warp_grid
        )
        FARL_AVAILABLE = True
    except Exception as e:
        logging.warning(f"⚠️ FARL 导入失败: {e}，人脸分割功能将不可用")

from cnocr import CnOcr

app = Flask(__name__)
app.secret_key = os.environ.get('FLASK_SECRET_KEY', 'medical-survey-secret-key')
CORS(app)

# 注册 Jinja2 过滤器供模板使用
@app.template_filter('translate_field')
def translate_field_filter(field_name):
    """Jinja2 过滤器：翻译字段名"""
    if not field_name:
        return field_name
    
    field_str = str(field_name).strip()
    
    # 先定义映射（在函数外部定义会更好，但为了保持简洁）
    mapping = {
        # 基本信息
        'name': '姓名',
        'patient-name': '姓名',
        'phone': '电话',
        'telephone': '电话',
        'mobile': '电话',
        'gender': '性别',
        'age': '年龄',
        'height': '身高',
        'weight': '体重',

        # 个人史
        'smoking-status': '是否吸烟',
        'drinking-status': '是否饮酒',
        'tongue-brushing': '是否刷舌头',
        'smoking-history': '吸烟史',
        'alcohol-history': '饮酒史',

        # 婚姻状况
        'marital-status': '婚姻状况',
        'marital': '婚姻状况',
        'unmarried': '未婚',
        'married': '已婚',
        'divorced': '离婚',
        'widowed': '丧偶',
        '其他（离异/丧偶）': '其他（离异/丧偶）',

        # 学历
        'education': '学历',
        'elementary': '小学及以下',
        '小学及以下': '小学及以下',
        'middle': '初中',
        '初中': '初中',
        'high': '高中',
        '高中': '高中',
        'associate': '专科',
        '专科': '专科',
        'bachelor': '本科',
        '本科': '本科',
        'master': '硕士及以上',
        '硕士及以上': '硕士及以上',

        # 职业
        'occupation': '职业',
        'student': '学生',
        '学生': '学生',
        'office': '办公/文职',
        '办公/文职': '办公/文职',
        'labor': '体力劳动',
        '体力劳动': '体力劳动',
        'freelance': '自由职业',
        '自由职业': '自由职业',
        '其他': '其他',

        # 睡眠
        'sleep-duration': '睡眠时长',
        'sleep-quality': '睡眠质量',
        '<6小时': '<6小时',
        '6-7小时': '6-7小时',
        '7-8小时': '7-8小时',
        '>8小时': '>8小时',
        '良好（易入睡、少醒）': '良好（易入睡、少醒）',
        '一般（入睡或维持睡眠偶有困难)': '一般（入睡或维持睡眠偶有困难)',
        '差（入睡困难/易醒 / 多梦）': '差（入睡困难/易醒 / 多梦）',

        # 精神压力
        'mental-stress': '长期精神压力',
        'none': '无',
        '无': '无',
        'mild': '轻',
        '轻': '轻',
        'moderate': '中',
        '中': '中',
        'severe': '重',
        '重': '重',

        # 民族
        'ethnicity': '民族',
        'ethnicity-detail': '民族详情',
        'han': '汉族',
        '汉族': '汉族',
        'minority': '少数民族',
        '少数民族': '少数民族',
        'hui': '回族',
        'man': '满族',
        'zhuang': '壮族',
        'miao': '苗族',
        'uygur': '维吾尔族',
        'tujia': '土家族',
        'yi': '彝族',
        'mongolian': '蒙古族',
        'buyei': '布依族',
        'dong': '侗族',
        'yao': '瑶族',
        'dai': '傣族',
        'korean': '朝鲜族',
        'bai': '白族',
        'hani': '哈尼族',

        # 系统性疾病
        'systemic-diseases': '系统性疾病',
        'hypertension': '高血压',
        'diabetes': '糖尿病',
        'autoimmune': '风湿/免疫性疾病',
        'chronic-pain': '慢性疼痛性疾病（偏头痛、肌痛）',
        '风湿/免疫性疾病': '风湿/免疫性疾病',
        '慢性疼痛性疾病（偏头痛、肌痛）': '慢性疼痛性疾病（偏头痛、肌痛）',

        # 精神心理相关疾病
        'psychological-disorders': '精神心理相关疾病',
        'anxiety': '焦虑',
        'depression': '抑郁',
        'sleep-disorder': '睡眠障碍',

        # 功能习惯
        'bruxism': '是否有夜磨牙',
        '是否有夜磨牙': '是否有夜磨牙',
        'teeth-clenching': '是否有紧咬牙/用力咬合习惯',
        '是否有紧咬牙/用力咬合习惯': '是否有紧咬牙/用力咬合习惯',
        'unilateral-chewing': '是否偏侧咀嚼',
        '是否偏侧咀嚼': '是否偏侧咀嚼',
        'unilateral-cheek-rest': '是否习惯单侧托腮',
        '是否习惯单侧托腮': '是否习惯单侧托腮',
        'chew-hard-food': '是否咀嚼硬物（坚果、冰块）',
        '是否咀嚼硬物（坚果、冰块）': '是否咀嚼硬物（坚果、冰块）',
        'rarely': '很少',
        '偶尔': '偶尔',
        'frequently': '经常',

        # 疼痛相关
        'pain-same-as-discomfort': '目前疼痛是否与日常不适"相同或非常相似"',
        'pain-side': '疼痛侧边',
        'pain-location': '疼痛部位',
        'pain-nature': '疼痛性质',
        'pain-level': '疼痛程度（VAS）',
        'pain-worsen-activities': '疼痛是否在下列活动中加重',
        'joint': '关节区',
        '关节区': '关节区',
        'chewing-muscle': '咀嚼肌',
        '咀嚼肌': '咀嚼肌',
        'preauricular': '耳前区',
        '耳前区': '耳前区',
        'temple': '太阳穴',
        '太阳穴': '太阳穴',
        'aching': '酸胀',
        '酸胀': '酸胀',
        'dull': '钝痛',
        '钝痛': '钝痛',
        'stabbing': '刺痛',
        '刺痛': '刺痛',
        'mild': '0-3（轻度）',
        '0-3（轻度）': '0-3（轻度）',
        'moderate': '4-6（中度）',
        '4-6（中度）': '4-6（中度）',
        'severe': '7-10（重度）',
        '7-10（重度）': '7-10（重度）',
        'opening': '张口',
        '张口': '张口',
        'chewing': '咀嚼',
        '咀嚼': '咀嚼',
        'yawning': '打哈欠',
        '打哈欠': '打哈欠',
        'speaking': '说话',
        '说话': '说话',

        # 弹响相关
        'clicking-sound': '弹响',
        '弹响': '弹响',
        'joint-locking-history': '是否有关节绞锁史',
        '是否有关节绞锁史': '是否有关节绞锁史',
        'accompanied-symptoms': '是否伴随',
        '是否伴随': '是否伴随',
        'headache': '头痛',
        '头痛': '头痛',
        'ear-fullness': '耳闷',
        '耳闷': '耳闷',
        'tinnitus': '耳鸣',
        '耳鸣': '耳鸣',
        'vertigo': '眩晕',
        '眩晕': '眩晕',

        # 咬合检查
        'dentition-status': '牙列情况',
        '牙列情况': '牙列情况',
        'complete': '完整',
        '完整': '完整',
        'missing': '缺失',
        '缺失': '缺失',
        'crowded': '拥挤',
        '拥挤': '拥挤',
        'spacing': '间隙',
        '间隙': '间隙',
        'overbite-status': '覆牙合情况',
        '覆牙合情况': '覆牙合情况',
        'normal': '正常',
        '正常': '正常',
        'deep-overbite': '深覆牙合',
        '深覆牙合': '深覆牙合',
        'open-bite': '开牙合',
        '开牙合': '开牙合',
        'overjet-status': '覆盖情况',
        '覆盖情况': '覆盖情况',
        'deep-overjet': '深覆盖',
        '深覆盖': '深覆盖',
        'reverse-overjet': '反覆盖',
        '反覆盖': '反覆盖',
        'midline-relation': '中线关系',
        '中线关系': '中线关系',
        'left-deviation': '左偏',
        '左偏': '左偏',
        'right-deviation': '右偏',
        '右偏': '右偏',
        'premature-contact': '是否存在早接触',
        '是否存在早接触': '是否存在早接触',
        'present': '有',
        '有': '有',
        'occlusal-interference': '是否存在咬合干扰',
        '是否存在咬合干扰': '是否存在咬合干扰',
        'protrusive': '前伸',
        '前伸': '前伸',
        'lateral': '侧方',
        '侧方': '侧方',
        'tooth-wear': '牙齿磨耗情况',
        '牙齿磨耗情况': '牙齿磨耗情况',
        '无明显磨耗（釉质轻度抛光样磨耗）': '无明显磨耗（釉质轻度抛光样磨耗）',
        '轻度磨耗（釉质明显磨耗，未暴露牙本质）': '轻度磨耗（釉质明显磨耗，未暴露牙本质）',
        'moderate': '中度磨耗（局部牙本质暴露）',
        '中度磨耗（局部牙本质暴露）': '中度磨耗（局部牙本质暴露）',
        '重度磨耗（广泛牙本质暴露/咬合面明显降低）': '重度磨耗（广泛牙本质暴露/咬合面明显降低）',

        # 触诊
        'left-masseter': '左侧咬肌',
        '左侧咬肌': '左侧咬肌',
        'right-masseter': '右侧咬肌',
        '右侧咬肌': '右侧咬肌',
        'left-temporalis': '左侧颞肌',
        '左侧颞肌': '左侧颞肌',
        'right-temporalis': '右侧颞肌',
        '右侧颞肌': '右侧颞肌',
        'left-tmj': '左侧关节',
        '左侧关节': '左侧关节',
        'right-tmj': '右侧关节',
        '右侧关节': '右侧关节',
        'painless': '无痛',
        '无痛': '无痛',
        'tenderness': '熟悉痛',
        '熟悉痛': '熟悉痛',
        'pain': '疼痛',
        '疼痛': '疼痛',

        # 下颌运动检查
        'max-mouth-opening': '最大开口度',
        '最大开口度': '最大开口度',
        'gte40': '≥40mm',
        '≥40mm': '≥40mm',
        '35-39': '35-39mm',
        '35-39mm': '35-39mm',
        'lte35': '≤35mm',
        '≤35mm': '≤35mm',
        'auxiliary-opening': '是否需要辅助开口',
        '是否需要辅助开口': '是否需要辅助开口',
        'opening-pattern': '开口型',
        '开口型': '开口型',
        'straight': '直线',
        '直线': '直线',
        'deviation': '偏斜',
        '偏斜': '偏斜',
        'deflection': '偏移',
        '偏移': '偏移',
        'deviation-direction': '偏斜方向',
        '偏斜方向': '偏斜方向',
        '左': '左',
        '右': '右',
        'protrusive-pain': '前伸运动是否疼痛',
        '前伸运动是否疼痛': '前伸运动是否疼痛',
        'lateral-pain': '侧方运动是否疼痛',
        '侧方运动是否疼痛': '侧方运动是否疼痛',

        # 关节弹响/杂音
        'joint-sound': '关节弹响/杂音',
        'joint-click': '是否有关节弹响',
        '是否有关节弹响': '是否有关节弹响',
        'click-phase': '弹响出现期',
        '弹响出现期': '弹响出现期',
        'closing': '闭口期',
        '闭口期': '闭口期',
        'both': '双期',
        '双期': '双期',
        'repeatable': '是否可重复',
        '是否可重复': '是否可重复',
        'friction-sound': '是否存在摩擦音',
        '是否存在摩擦音': '是否存在摩擦音',
        '侧向': '侧向',

        # 初步诊断
        'preliminary-diagnosis': '初步诊断判断',
        '初步诊断判断': '初步诊断判断',
        'muscular': '疑似肌源性 TMD',
        '疑似肌源性 TMD': '疑似肌源性 TMD',
        'articular': '疑似关节源性 TMD',
        '疑似关节源性 TMD': '疑似关节源性 TMD',
        'mixed': '混合型 TMD',
        '混合型 TMD': '混合型 TMD',
        'non-tmd': '非 TMD',
        '非 TMD': '非 TMD',

        # 面部外伤史
        'maxillofacial-trauma': '面部外伤史',
        '面部外伤史': '面部外伤史',
        # 正畸治疗史
        'orthodontic-treatment': '正畸治疗史',
        '正畸治疗史': '正畸治疗史',
        # 口腔修复史
        'dental-restoration-history': '口腔修复史',
        '口腔修复史': '口腔修复史',
        'fixed-denture': '固定义齿',
        '活动义齿': '活动义齿',
        'implant': '种植修复',
        # 颞下颌关节治疗史
        'tmj-treatment': '颞下颌关节治疗史',
        '颞下颌关节治疗史': '颞下颌关节治疗史',
        'medication': '药物',
        '药物': '药物',
        'physiotherapy': '理疗',
        '理疗': '理疗',
        'occlusal-splint': '咬合板',
        '咬合板': '咬合板',
        'joint-injection': '关节注射',
        '关节注射': '关节注射',

        # 生活方式
        'former': '既往',
        '既往': '既往',
        'current': '当前',
        '当前': '当前',
        'occasional': '偶尔',
        '频繁': '频繁',
    }
    
    # 家族史
    mapping2 = {
        'gastric-cancer-family-history': '胃癌家族史',
        'family-member-details': '家族成员详情',
        
        # 家族史选项（支持ID和中文值）
        '无': '无',
        '有': '有',
        
        # 既往史
        'cancer-history': '是否得过癌症',
        'other-cancer-name': '具体癌症名称',
        'chronic-disease': '慢性疾病',
        'helicobacter-pylori': '幽门螺杆菌',
        
        # 气体收集
        'gas-collection': '气体收集',
        'gas-collection-notes': '气体收集备注',
        'gas-collection-photos': '气体收集照片',
        
        # 数据录入
        'hospital-name': '医院名称',
        'data-entry-person': '录入人',
        'data-accuracy': '数据准确性',
        
        # 医疗标识符字段（支持大小写）
        'outpatient-number': '门诊号',
        'OUTPATIENT-NUMBER': '门诊号',
        'outpatient_number': '门诊号',
        'exam-category': '检查类别',
        'EXAM-CATEGORY': '检查类别',
        'exam_category': '检查类别',
        'exam-category-2': '检查类别2',
        'EXAM-CATEGORY-2': '检查类别2',
        'exam_category_2': '检查类别2',
        'exam-category-3': '检查类别3',
        'EXAM-CATEGORY-3': '检查类别3',
        'exam_category_3': '检查类别3',
        'barcode-id': '条码编号',
        'BARCODE-ID': '条码编号',
        'barcode_id': '条码编号',
        'barcode-id-2': '条码编号2',
        'BARCODE-ID-2': '条码编号2',
        'barcode_id_2': '条码编号2',
        
        # 结直肠癌家族史（支持大小写）
        'colorectal-cancer-family-history': '结直肠癌家族史',
        'COLORECTAL-CANCER-FAMILY-HISTORY': '结直肠癌家族史',
        'colorectal_cancer_family_history': '结直肠癌家族史',
        'colorectal-family-member-details': '结直肠癌家族成员详情',
        'COLORECTAL-FAMILY-MEMBER-DETAILS': '结直肠癌家族成员详情',
        'colorectal_family_member_details': '结直肠癌家族成员详情',
        
        # 选项值 - 性别
        'male': '男',
        'female': '女',
        'other': '其他',
        
        # 选项值 - 吸烟/饮酒状态（支持ID和中文值）
        'yes-not-quit': '是，未戒',
        '是，未戒': '是，未戒',
        'no-quit': '否，已戒',
        '否，已戒': '否，已戒',
        'never': '从不',
        '从不': '从不',
        'yes-current': '是，当前吸烟',
        'no': '否',
        'yes': '是',
        'current': '当前吸烟',
        'quit': '已戒烟',
        
        # 选项值 - 医学状态
        'positive': '阳性',
        'negative': '阴性',
        'cured': '已治愈',
        'unknown': '未知',
        'not-tested': '未检测',
        
        # 幽门螺杆菌选项
        'current': '现在有',
        'unclear': '不清楚',
        '从来没有': '从来没有',
        '已根除': '已根除',
        '现在有': '现在有',
        '不清楚': '不清楚',
        
        # 疾病名称
        'gastric-cancer': '胃癌',
        'esophageal-cancer': '食管癌',
        'colorectal-cancer': '结直肠癌',
        'other-cancer': '其他癌症',
        'none': '无',
        'diabetes': '糖尿病',
        'hypertension': '高血压',
        'coronary-heart-disease': '冠心病',
        'heart-disease': '心脏病',
        'liver-disease': '肝病',
        'kidney-disease': '肾病',
        
        # 癌症选项（支持ID和中文值）
        'no': '否',
        '否': '否',
        'gastric-cancer': '胃癌',
        '胃癌': '胃癌',
        'esophageal-cancer': '食管癌',
        '食管癌': '食管癌',
        'colorectal-cancer': '结直肠癌',
        '结直肠癌': '结直肠癌',
        'other-cancer': '其他癌症',
        '其他癌症': '其他癌症',
        
        # 慢性疾病选项（支持中文值）
        '无': '无',
        '糖尿病': '糖尿病',
        '高血压': '高血压',
        '冠心病': '冠心病',
        
        # 数据准确性
        'confirm': '确认',
        'verified': '已验证',
        'unverified': '未验证',
    }

    # 合并所有映射
    all_mapping = {**mapping, **mapping2}
    
    # 先尝试直接匹配
    if field_str in all_mapping:
        return all_mapping[field_str]
    
    # 处理动态字段（带数字后缀的字段）
    # 例如：barcode-id-2, exam-category-3 等
    # 匹配模式：字段名-数字 或 字段名_数字
    dynamic_patterns = [
        (r'^(barcode-id|BARCODE-ID|barcode_id)(-|_)(\d+)$', '条码编号'),
        (r'^(exam-category|EXAM-CATEGORY|exam_category)(-|_)(\d+)$', '检查类别'),
    ]
    
    for pattern, base_name in dynamic_patterns:
        match = re.match(pattern, field_str)
        if match:
            suffix = match.group(3)
            return f'{base_name}{suffix}'
    
    # 如果都不匹配，返回原字段名（保持原样，不翻译）
    return field_str
# ==================== 管理后台配置 ====================

ADMIN_USERNAME = os.environ.get('ADMIN_USERNAME', 'admin')
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', 'admin123')


def is_admin_authenticated() -> bool:
    return session.get('admin_authenticated') is True


def admin_login(username: str, password: str) -> bool:
    provided_user = (username or '').strip()
    provided_pass = (password or '').strip()
    if not provided_user or not provided_pass:
        return False
    if provided_user != ADMIN_USERNAME:
        return False
    if ADMIN_PASSWORD and ADMIN_PASSWORD.startswith('pbkdf2:'):
        from werkzeug.security import check_password_hash
        return check_password_hash(ADMIN_PASSWORD, provided_pass)
    return provided_pass == ADMIN_PASSWORD


def admin_logout_user():
    session.pop('admin_authenticated', None)
    session.pop('admin_username', None)


def require_admin():
    if not is_admin_authenticated():
        return redirect(url_for('admin_login_view', next=request.url))
    return None


def _get_dashboard_data():
    if mongo_db is None:
        raise RuntimeError('database not configured')

    try:
        sr = mongo_db['surveyresponses']
        photos = mongo_db['photos']

        overview_sr = list(sr.aggregate([
            { '$group': {
                '_id': None,
                'totalSubmissions': { '$sum': 1 },
                'totalPhotos': { '$sum': { '$size': { '$ifNull': ['$photos', []] } } },
                'avgPhotosPerSubmission': { '$avg': { '$size': { '$ifNull': ['$photos', []] } } },
                'latestSubmission': { '$max': '$createdAt' },
                'oldestSubmission': { '$min': '$createdAt' }
            }}
        ]))

        overview_ph = list(photos.aggregate([
            { '$match': { 'status': { '$ne': 'deleted' } } },
            { '$group': {
                '_id': None,
                'totalPhotos': { '$sum': 1 },
                'totalSize': { '$sum': '$size' },
                'avgSize': { '$avg': '$size' },
                'maxSize': { '$max': '$size' },
                'minSize': { '$min': '$size' }
            }}
        ]))

        seven = datetime.utcnow() - timedelta(days=7)
        recent = list(sr.aggregate([
            { '$match': { 'createdAt': { '$gte': seven } } },
            { '$group': {
                '_id': {
                    'year': { '$year': '$createdAt' },
                    'month': { '$month': '$createdAt' },
                    'day': { '$dayOfMonth': '$createdAt' }
                },
                'count': { '$sum': 1 },
                'photoCount': { '$sum': { '$size': { '$ifNull': ['$photos', []] } } }
            }},
            { '$sort': { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
        ]))

        status_dist = list(sr.aggregate([
            { '$group': { '_id': '$status', 'count': { '$sum': 1 } } }
        ]))

        photo_type = list(photos.aggregate([
            { '$match': { 'status': { '$ne': 'deleted' } } },
            { '$group': { '_id': '$questionId', 'count': { '$sum': 1 }, 'totalSize': { '$sum': '$size' } } }
        ]))

        return {
            'overview': {
                'surveys': (overview_sr[0] if overview_sr else {
                    'totalSubmissions': 0,
                    'totalPhotos': 0,
                    'avgPhotosPerSubmission': 0,
                    'latestSubmission': None,
                    'oldestSubmission': None
                }),
                'photos': (overview_ph[0] if overview_ph else {
                    'totalPhotos': 0,
                    'totalSize': 0,
                    'avgSize': 0,
                    'maxSize': 0,
                    'minSize': 0
                })
            },
            'recent_submissions': recent,
            'status_distribution': status_dist,
            'photo_type_distribution': photo_type
        }
    except Exception as e:
        logger.error(f'仪表盘数据聚合失败: {e}')
        raise


def _query_admin_surveys(page: int = 1, limit: int = 20, **filters):
    if mongo_db is None:
        raise RuntimeError('database not configured')

    q_status = filters.get('status')
    start_date = filters.get('start_date')
    end_date = filters.get('end_date')
    search = filters.get('search')
    sort_by = filters.get('sort_by') or 'createdAt'
    sort_order = filters.get('sort_order') or 'desc'

    query = {}
    if q_status and q_status != 'all':
        query['status'] = q_status
    if start_date or end_date:
        query['createdAt'] = {}
        if start_date:
            query['createdAt']['$gte'] = datetime.fromisoformat(start_date)
        if end_date:
            query['createdAt']['$lte'] = datetime.fromisoformat(end_date)
        if not query['createdAt']:
            query.pop('createdAt', None)
    if search:
        query['$or'] = [
            { 'surveyNumber': { '$regex': search, '$options': 'i' } },
            { 'submissionId': { '$regex': search, '$options': 'i' } },
            { 'metadata.ipAddress': { '$regex': search, '$options': 'i' } },
            { 'notes': { '$regex': search, '$options': 'i' } }
        ]

    sort_direction = -1 if sort_order == 'desc' else 1
    skip = (page - 1) * limit

    sr_col = mongo_db['surveyresponses']
    total = sr_col.count_documents(query)
    cursor = sr_col.find(query).sort([(sort_by, sort_direction)]).skip(skip).limit(limit)

    items = []
    for doc in cursor:
        doc_json = _to_jsonable(doc)
        doc_json['photoCount'] = len(doc.get('photos') or [])
        doc_json['surveyTitle'] = get_survey_title_from_id(doc.get('surveyId'))
        created_at = doc.get('createdAt')
        if isinstance(created_at, datetime):
            doc_json['createdAtDisplay'] = created_at.strftime('%Y-%m-%d %H:%M')
        else:
            doc_json['createdAtDisplay'] = ''
        meta = doc.get('metadata') or {}
        doc_json['ipAddress'] = meta.get('ipAddress')
        doc_json['userAgent'] = meta.get('userAgent')
        items.append(doc_json)

    pipeline = []
    if query:
        pipeline.append({ '$match': query })
    pipeline.append({ '$group': { '_id': '$status', 'count': { '$sum': 1 } } })
    status_counts = list(sr_col.aggregate(pipeline)) if sr_col.count_documents({}) else []

    return {
        'items': items,
        'pagination': {
            'current_page': page,
            'items_per_page': limit,
            'total_items': total,
            'total_pages': (total + limit - 1) // limit,
            'has_next': page * limit < total,
            'has_prev': page > 1
        },
        'status_counts': status_counts,
        'filters': {
            'status': q_status or 'all',
            'start_date': start_date or '',
            'end_date': end_date or '',
            'search': search or '',
            'sort_by': sort_by,
            'sort_order': sort_order
        }
    }


def _get_admin_survey_detail(identifier: str):
    if mongo_db is None:
        raise RuntimeError('database not configured')

    col = mongo_db['surveyresponses']
    if _is_valid_objectid(identifier):
        doc = col.find_one({'_id': ObjectId(identifier)})
    else:
        doc = col.find_one({'submissionId': identifier})
    if not doc:
        return None

    doc_json = _to_jsonable(doc)
    doc_json['surveyTitle'] = get_survey_title_from_id(doc_json.get('surveyId'))
    created_at = doc.get('createdAt')
    if isinstance(created_at, datetime):
        doc_json['createdAtDisplay'] = created_at.strftime('%Y-%m-%d %H:%M:%S')
    meta = doc.get('metadata') or {}
    doc_json['ipAddress'] = meta.get('ipAddress')
    doc_json['userAgent'] = meta.get('userAgent')

    photos = list(mongo_db['photos'].find({ 'surveySubmissionId': doc_json.get('submissionId'), 'status': { '$ne': 'deleted' } }).sort([('uploadedAt', 1)]))
    doc_json['photoCount'] = len(photos)

    # 转换照片数据并格式化日期
    photos_json = []
    for p in photos:
        p_json = _to_jsonable(p)
        # 格式化上传时间为更易读的格式
        if 'uploadedAt' in p_json and p_json['uploadedAt']:
            try:
                if isinstance(p_json['uploadedAt'], str):
                    # ISO 格式字符串，只取前16位 (YYYY-MM-DD HH:MM)
                    p_json['uploadedAtDisplay'] = p_json['uploadedAt'][:16].replace('T', ' ')
                else:
                    p_json['uploadedAtDisplay'] = str(p_json['uploadedAt'])[:16]
            except Exception:
                p_json['uploadedAtDisplay'] = '-'
        else:
            p_json['uploadedAtDisplay'] = '-'
        photos_json.append(p_json)

    return doc_json, photos_json


def _update_surveys_status(ids: list[str], status: str, notes: str | None = None) -> int:
    if mongo_db is None:
        raise RuntimeError('database not configured')
    if not ids:
        return 0
    res = mongo_db['surveyresponses'].update_many(
        { 'submissionId': { '$in': ids } },
        { '$set': { 'status': status, 'notes': notes, 'updatedAt': datetime.utcnow() } }
    )
    return res.modified_count


def _delete_surveys(ids: list[str], delete_files: bool = False) -> int:
    if mongo_db is None:
        raise RuntimeError('database not configured')
    if not ids:
        return 0

    col = mongo_db['surveyresponses']
    surveys = list(col.find({ 'submissionId': { '$in': ids } }))

    photos_col = mongo_db['photos']
    related_photos = list(photos_col.find({ 'surveySubmissionId': { '$in': ids } }))

    if delete_files:
        for survey in surveys:
            for p in (survey.get('photos') or []):
                try:
                    fp = os.path.join(UPLOADS_DIR, p.get('filename', ''))
                    if fp and os.path.exists(fp):
                        os.remove(fp)
                except Exception as fe:
                    logger.warning(f'删除照片文件失败: {fe}')
        for p in related_photos:
            try:
                storage = p.get('storage') or {}
                if storage.get('path') and os.path.exists(storage['path']):
                    os.remove(storage['path'])
            except Exception as fe:
                logger.warning(f'删除文件失败: {fe}')

    photos_col.delete_many({ 'surveySubmissionId': { '$in': ids } })
    result = col.delete_many({ 'submissionId': { '$in': ids } })
    return result.deleted_count


def _add_tags_to_surveys(ids: list[str], tags: list[str]) -> int:
    if mongo_db is None:
        raise RuntimeError('database not configured')
    if not ids or not tags:
        return 0
    res = mongo_db['surveyresponses'].update_many(
        { 'submissionId': { '$in': ids } },
        { '$addToSet': { 'tags': { '$each': tags } }, '$set': { 'updatedAt': datetime.utcnow() } }
    )
    return res.modified_count


@app.route('/admin/export', methods=['GET', 'POST'])
def admin_export_page():
    if not is_admin_authenticated():
        return redirect(url_for('admin_login_view', next=request.url))

    filters = {
        'status': request.form.get('status', request.args.get('status', 'all')),
        'start_date': request.form.get('startDate', request.args.get('startDate')),
        'end_date': request.form.get('endDate', request.args.get('endDate')),
        'format': request.form.get('format', request.args.get('format', 'csv')),
        'include_photos': request.form.get('includePhotos') == 'true'
    }

    download_url = None
    if request.method == 'POST':
        download_url = url_for(
            'api_admin_export',
            format=filters['format'],
            status=filters['status'],
            startDate=filters['start_date'],
            endDate=filters['end_date'],
            includePhotos='true' if filters['include_photos'] else 'false'
        )
        flash('导出任务已准备，请点击下方链接下载。', 'success')

    return render_template(
        'admin/export.html',
        filters=filters,
        download_url=download_url,
        admin_name=session.get('admin_username')
    )

# 配置日志
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ==================== 模型路径配置 ====================
MODEL_DIR = os.path.join(os.path.dirname(__file__), 'models')
# ==================== Node.js 后端集成（反向代理 + 子进程启动） ====================

# Node.js 后端基础 URL（内部端口 5000）
NODE_BASE_URL = os.environ.get('NODE_BASE_URL', 'http://192.168.1.27:5000')

# ==================== OCR.space 配置 ====================
OCR_SPACE_ENDPOINT = 'https://api.ocr.space/parse/image'
OCR_SPACE_API_KEY = os.environ.get('OCR_SPACE_API_KEY', 'K87236226888957')
OCR_SPACE_LANGUAGE = os.environ.get('OCR_SPACE_LANGUAGE', 'chs')

# ==================== MongoDB 连接（纯 Python 集成） ====================
# 默认使用本机 MongoDB 端口 27017，如需覆盖请设置环境变量 MONGODB_URI
# 注意：0.0.0.0 只能作为绑定地址，不能作为客户端连接地址，客户端应使用 127.0.0.1 或实际 IP
MONGODB_URI = os.environ.get(
    'MONGODB_URI',
    'mongodb://127.0.0.1:27017/medical-survey'
)
mongo_client = None
mongo_db = None

def init_mongo():
    global mongo_client, mongo_db
    try:
        logger.info(f'📡 正在连接 MongoDB: {MONGODB_URI}')
        mongo_client = pymongo.MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
        mongo_db = mongo_client.get_default_database() if '/' in MONGODB_URI.split('://',1)[1] else mongo_client['medical-survey']
        # 预热连接
        mongo_client.admin.command('ping')
        # 建立 SurveyNumber 索引
        try:
            mongo_db['surveynumbers'].create_index('date', unique=True)
        except Exception as idx_err:
            # 索引可能已存在，忽略错误
            logger.debug(f'索引创建提示: {idx_err}')
        logger.info(f'✅ MongoDB 连接成功，数据库: {mongo_db.name}')
    except pymongo.errors.ServerSelectionTimeoutError as e:
        logger.error(f'❌ MongoDB 连接超时: {e}')
        logger.error(f'   请检查 MongoDB 是否在运行: {MONGODB_URI}')
        logger.error(f'   提示: 如果 MongoDB 在本地运行，请使用 mongodb://127.0.0.1:27017/medical-survey')
        mongo_client = None
        mongo_db = None
    except pymongo.errors.ConfigurationError as e:
        logger.error(f'❌ MongoDB 配置错误: {e}')
        logger.error(f'   连接字符串: {MONGODB_URI}')
        mongo_client = None
        mongo_db = None
    except Exception as e:
        logger.error(f'❌ MongoDB 连接失败: {type(e).__name__}: {e}')
        logger.error(f'   连接字符串: {MONGODB_URI}')
        import traceback
        logger.error(traceback.format_exc())
        mongo_client = None
        mongo_db = None

# 模块导入时初始化 MongoDB，确保在 Gunicorn / WSGI 环境下也已配置好 mongo_db
init_mongo()

def ocr_space_file(filename: str, overlay: bool = False, language: str | None = None) -> Dict[str, Any]:
    """调用 OCR.space API 识别本地图像文件。"""
    payload = {
        'isOverlayRequired': overlay,
        'apikey': OCR_SPACE_API_KEY,
        'language': language or OCR_SPACE_LANGUAGE,
    }

    with open(filename, 'rb') as image_file:
        response = requests.post(
            OCR_SPACE_ENDPOINT,
            files={'image': image_file},
            data=payload,
            timeout=60
        )

    response.raise_for_status()
    text = response.content.decode('utf-8-sig')
    return json.loads(text)


def parse_ocr_text(parsed_text: str, raw_ocr_results: list = None) -> Dict[str, Any]:
    """从 OCR 识别文本中提取结构化字段。"""
    if not parsed_text:
        return {
            'fields': {},
            'extras': {},
            'lines': [],
        }

    normalized = parsed_text.replace('\r', '\n')
    normalized = normalized.replace('：', ':')
    lines = [line.strip() for line in normalized.split('\n') if line.strip()]
    joined = '\n'.join(lines)

    fields: Dict[str, str] = {}
    extras: Dict[str, str] = {}

    # Track best matches with scores for each field
    best_matches = {
        'name': {'value': None, 'score': -1},
        'gender': {'value': None, 'score': -1},
        'age': {'value': None, 'score': -1},
        'caseNumber': {'value': None, 'score': -1},
        'examRoom': {'value': None, 'score': -1},
    }

    def _clean_name_value(raw: str) -> str:
        """Keep only Chinese characters and English letters in 姓名字段."""
        if not raw:
            return ''
        # Extract only A-Z / a-z / CJK Unified Ideographs, drop digits and symbols
        parts = re.findall(r'[A-Za-z\u4e00-\u9fff]+', str(raw))
        return ''.join(parts)

    def _normalize_digit_like(raw: str) -> str:
        """Normalize common OCR misrecognitions in digit-like strings.

        - 将 'O', 'o', 'Ｄ' 等视为 '0'
        - 将 'I', 'l', '丨', '|' 等视为 '1'
        - 去掉空格和常见分隔符
        """
        if not raw:
            return ''
        mapping = {
            'O': '0', 'o': '0', 'Ｄ': '0', '〇': '0',
            'I': '1', 'l': '1', '丨': '1', '|': '1', 'ｌ': '1',
        }
        cleaned_chars = []
        for ch in str(raw):
            if ch in mapping:
                cleaned_chars.append(mapping[ch])
            elif ch.isdigit() or ch.upper() == 'X':
                cleaned_chars.append(ch)
            # skip spaces and obvious non-digit separators
            elif ch in [' ', '-', '_']:
                continue
        return ''.join(cleaned_chars)
    
    # Process raw OCR results to find highest-scoring matches
    print(raw_ocr_results)
    if raw_ocr_results:
        for entry in raw_ocr_results:
            if isinstance(entry, dict):
                text = entry.get('text', '')
                score = entry.get('score', 0)
                if text:
                    text_str = str(text).strip()
                    
                    # Check for name (姓名)
                    name_match = re.search(r'姓名[:]?\s*([^\s\n性别]+)', text_str)
                    if name_match and score > best_matches['name']['score']:
                        raw_name = name_match.group(1).strip()
                        cleaned_name = _clean_name_value(raw_name)
                        if cleaned_name:
                            best_matches['name']['value'] = cleaned_name
                            best_matches['name']['score'] = score
                    
                    # Check for gender (性别)
                    gender_match = re.search(r'性别[:，,\s]*([男女])', text_str)
                    if gender_match and score > best_matches['gender']['score']:
                        best_matches['gender']['value'] = gender_match.group(1).strip()
                        best_matches['gender']['score'] = score
                    
                    # Check for age (年龄)
                    age_match = re.search(r'年龄[:，,\s]*(\d{1,3})', text_str)
                    if age_match and score > best_matches['age']['score']:
                        best_matches['age']['value'] = age_match.group(1).strip()
                        best_matches['age']['score'] = score
                    
                    # Check for case number (门诊号)
                    case_number_match = re.search(r'(?:门诊号|病人号)[:：]?\s*([0-9A-Za-z-]+)', text_str)
                    if case_number_match and score > best_matches['caseNumber']['score']:
                        best_matches['caseNumber']['value'] = case_number_match.group(1).strip()
                        best_matches['caseNumber']['score'] = score
                    
                    # Check for exam room (检查室)
                    exam_room_match = re.search(r'检查室[:：]?\s*([^\n]+)', text_str)
                    if exam_room_match and score > best_matches['examRoom']['score']:
                        best_matches['examRoom']['value'] = exam_room_match.group(1).strip()
                        best_matches['examRoom']['score'] = score
    
    # Use best matches if found, otherwise fallback to joined text
    if best_matches['name']['value']:
        fields['name'] = best_matches['name']['value']
    else:
        name_match = re.search(r'姓名[:]?\s*([^\s\n性别]+)', joined)
        if name_match:
            raw_name = name_match.group(1).strip()
            cleaned_name = _clean_name_value(raw_name)
            if cleaned_name:
                fields['name'] = cleaned_name
    
    if best_matches['gender']['value']:
        gender_raw = best_matches['gender']['value']
        extras['genderRaw'] = gender_raw
        if gender_raw == '男':
            fields['gender'] = 'male'
        elif gender_raw == '女':
            fields['gender'] = 'female'
    else:
        gender_match = re.search(r'性别[:，,\s]*([男女])', joined)
        if gender_match:
            gender_raw = gender_match.group(1).strip()
            extras['genderRaw'] = gender_raw
            if gender_raw == '男':
                fields['gender'] = 'male'
            elif gender_raw == '女':
                fields['gender'] = 'female'
    
    if best_matches['age']['value']:
        fields['age'] = best_matches['age']['value']
    else:
        age_match = re.search(r'年龄[:，,\s]*(\d{1,3})', joined)
        if age_match:
            fields['age'] = age_match.group(1).strip()
    
    if best_matches['caseNumber']['value']:
        # 归一化为身份证样式（18 或 15 位，末位可为 X）
        raw_cn = best_matches['caseNumber']['value']
        norm_cn = _normalize_digit_like(raw_cn)
        if len(norm_cn) in (15, 18):
            extras['caseNumber'] = norm_cn
        else:
            extras['caseNumber'] = raw_cn
    else:
        case_number_match = re.search(r'(?:门诊号|病人号|身份证号)[:：]?\s*([0-9A-Za-zOolI丨\-]+)', joined)
        if case_number_match:
            raw_cn = case_number_match.group(1).strip()
            norm_cn = _normalize_digit_like(raw_cn)
            if len(norm_cn) in (15, 18):
                extras['caseNumber'] = norm_cn
            else:
                extras['caseNumber'] = raw_cn
    
    if best_matches['examRoom']['value']:
        extras['examRoom'] = best_matches['examRoom']['value']
    else:
        exam_room_match = re.search(r'检查室[:：]?\s*([^\n]+)', joined)
        if exam_room_match:
            extras['examRoom'] = exam_room_match.group(1).strip()
    
    hospital_line = next((line for line in lines if '医院' in line), None)
    if hospital_line:
        fields['hospitalName'] = hospital_line.strip()

    # Find all exam categories (检查类别) with scores
    exam_category_candidates = []  # legacy, not used for ordering anymore
    exam_category_scores = {}
    exam_category_positions = {}
    
    # Define valid complete exam category names (whitelist approach)
    valid_exam_categories = [
        '无痛胃镜', '无痛肠镜', '无痛结肠镜', '无痛胃肠镜',
        '普通胃镜', '普通肠镜', '普通结肠镜', '普通胃肠镜',
        '胃镜', '肠镜', '结肠镜', '胃肠镜', '内镜', '消化内镜',
        '超声检查', 'CT检查', 'MRI检查', 'X光检查',
        '活检', '病理检查', '内窥镜检查'
    ]
    
    def is_valid_exam_category(category_text: str, score: float) -> bool:
        """Validate if detected exam category is legitimate"""
        if not category_text or len(category_text) < 2:
            return False
        # Require minimum confidence score of 0.4 for better accuracy
        if score < 0.4:
            return False
        # Check if the text matches or contains a valid complete exam category
        category_lower = category_text.strip()
        for valid_cat in valid_exam_categories:
            if valid_cat in category_lower:
                return True
        return False
    
    # Check raw OCR results for exam categories with scores (preserve detection order)
    if raw_ocr_results:
        for idx, entry in enumerate(raw_ocr_results):
            if isinstance(entry, dict):
                text = entry.get('text', '')
                score = entry.get('score', 0)
                if text:
                    text_str = str(text).strip()
                    # Check if this text contains something like "检查类别"，
                    # 兼容常见的 OCR 误识别（例如："检查查别"）。
                    if '检查' in text_str and ('类别' in text_str or '查别' in text_str):
                        # 更宽松的匹配："检(查|審)[类查][别部]? : 内容"
                        category_match = re.search(r'检[查審][类查][别部]?[:：]?\s*([^\n]+)', text_str)
                        if category_match:
                            category = category_match.group(1).strip()
                            # Validate the category before accepting
                            if category and is_valid_exam_category(category, score):
                                # Record earliest OCR index for each category
                                if category not in exam_category_positions:
                                    exam_category_positions[category] = idx
                                    exam_category_scores[category] = score
                                else:
                                    # Update score if higher, keep earliest position
                                    if score > exam_category_scores.get(category, 0):
                                        exam_category_scores[category] = score
    
    # Fallback: Find exam categories from joined text if none found with scores
    # Only use fallback if no valid categories were found with scores
    if not exam_category_positions:
        exam_category_matches = re.findall(r'检[查審]类别[:：]?\s*([^\n]+)', joined)
        for match in exam_category_matches:
            category = match.strip()
            # Also validate fallback categories
            if category and is_valid_exam_category(category, 0.5):  # Use default score for fallback
                if category not in exam_category_positions:
                    # Use a large index so OCR-detected categories (if any) stay ahead
                    exam_category_positions[category] = len(lines)
                    exam_category_scores[category] = 0.5

    # Derive detection-order categories from positions (smallest index first)
    detection_order_categories = []
    if exam_category_positions:
        detection_order_categories = [cat for cat, _ in sorted(exam_category_positions.items(), key=lambda item: item[1])]

    # Store all unique exam categories as an array in detection order
    if len(detection_order_categories) > 0:
        # Keep original detection order so that index 1 ↔ 条码1，index 2 ↔ 条码2
        extras['checkCategories'] = detection_order_categories
        # Also keep single value for backward compatibility
        extras['checkCategory'] = detection_order_categories[0]

    report_time_match = re.search(r'报到时间[:：]?\s*([^\n]+)', joined)
    if report_time_match:
        extras['reportTime'] = report_time_match.group(1).strip()

    # 排队号不再识别，保持为空

    # Find all potential barcode IDs
    # 规则：条码号始终为 11 位数字，且以年份开头（例如 2024、2025、2026），
    # 这里先允许 OCR 把 0/1 识别错（O/I/l 等），再用 _normalize_digit_like 纠正。
    barcode_candidates = []
    # 先宽松匹配，后面再用 _normalize_digit_like 收紧长度与内容
    barcode_pattern = r'(202[0-9][0-9OolI丨]{7})'
    # Keep (ocr_index, barcode_value) pairs to support sequential pairing with 检查类别
    barcode_entries = []

    # First, look for labeled barcodes like "条码: 20251234567"
    labeled_barcodes = re.findall(r'(?:条码|编号|ID)[:：]?\s*' + barcode_pattern, joined)
    for bc in labeled_barcodes:
        bc_norm = _normalize_digit_like(bc)
        if len(bc_norm) == 11 and bc_norm.isdigit() and bc_norm not in barcode_candidates:
            barcode_candidates.append(bc_norm)

    # Then look for standalone 11-digit numeric strings that look like barcode IDs
    standalone_barcodes = re.findall(barcode_pattern, joined)
    for candidate in standalone_barcodes:
        norm = _normalize_digit_like(candidate)
        if len(norm) != 11 or not norm.isdigit():
            continue
        # Skip if already captured as case number or queue number
        if norm == extras.get('caseNumber') or norm == extras.get('queueNumber'):
            continue
        if norm not in barcode_candidates:
            barcode_candidates.append(norm)

    # Also check individual lines for pure 11-digit numeric strings
    for line in lines:
        line_stripped = line.strip()
        norm_line = _normalize_digit_like(line_stripped)
        if norm_line and re.match(r'^202[0-9]\d{7}$', norm_line):
            if norm_line not in barcode_candidates:
                if norm_line != extras.get('caseNumber') and norm_line != extras.get('queueNumber'):
                    barcode_candidates.append(norm_line)

    # Also check raw OCR results directly - each OCR entry might contain a separate barcode
    if raw_ocr_results:
        for idx, entry in enumerate(raw_ocr_results):
            if isinstance(entry, dict):
                text = entry.get('text', '')
                if text:
                    text_str = str(text).strip()
                    norm_text = _normalize_digit_like(text_str)
                    # Check if this text is a pure 11-digit barcode
                    if re.match(r'^202[0-9]\d{7}$', norm_text):
                        if norm_text not in barcode_candidates:
                            if norm_text != extras.get('caseNumber') and norm_text != extras.get('queueNumber'):
                                barcode_candidates.append(norm_text)
                        # Record this barcode occurrence with its OCR index
                        barcode_entries.append((idx, norm_text))
                    # Also extract any 11-digit sequences from this text
                    numeric_matches = re.findall(barcode_pattern, text_str)
                    for match in numeric_matches:
                        bc_val_raw = match.strip()
                        bc_val = _normalize_digit_like(bc_val_raw)
                        if bc_val and len(bc_val) == 11 and bc_val.isdigit():
                            barcode_entries.append((idx, bc_val))
                            if bc_val not in barcode_candidates:
                                if bc_val != extras.get('caseNumber') and bc_val != extras.get('queueNumber'):
                                    barcode_candidates.append(bc_val)
    
    # Remove duplicates and filter similar ones
    unique_barcodes = []
    for bc in barcode_candidates:
        # Check if this barcode is similar to any already collected
        is_similar = False
        for existing in unique_barcodes:
            # Only consider identical as similar (not similar if they differ at all)
            if bc == existing:
                is_similar = True
                break
        if not is_similar:
            unique_barcodes.append(bc)

    # Reorder barcodes so that for each 检查类别 we pick
    # the first barcode that appears AFTER it in raw_ocr_results.
    reordered_barcodes = list(unique_barcodes)
    try:
        categories_for_pairing = extras.get('checkCategories') or []
        if categories_for_pairing and barcode_entries:
            used_barcodes = set()
            paired = []

            # For each exam category (in detection order), pick first later barcode
            for cat in categories_for_pairing:
                cat_idx = exam_category_positions.get(cat)
                if cat_idx is None:
                    continue
                best_bc = None
                best_entry_idx = None
                for entry_idx, bc_val in barcode_entries:
                    if entry_idx <= cat_idx:
                        continue
                    if bc_val in used_barcodes:
                        continue
                    if best_entry_idx is None or entry_idx < best_entry_idx:
                        best_entry_idx = entry_idx
                        best_bc = bc_val
                if best_bc:
                    used_barcodes.add(best_bc)
                    paired.append(best_bc)

            # Append remaining barcodes that were not paired yet, keep their original order
            for bc in unique_barcodes:
                if bc not in used_barcodes and bc not in paired:
                    paired.append(bc)

            if paired:
                reordered_barcodes = paired
    except Exception:
        # Fallback: keep original order if anything goes wrong
        reordered_barcodes = list(unique_barcodes)

    # Log detected barcodes for debugging
    if len(reordered_barcodes) > 0:
        logger.info(f'🔍 Detected {len(reordered_barcodes)} barcode(s): {reordered_barcodes}')

    # Store all unique barcodes (after reordering) as an array
    if len(reordered_barcodes) > 0:
        extras['barcodeIds'] = reordered_barcodes

    return {
        'fields': fields,
        'extras': extras,
        'lines': lines,
    }


def start_node_backend():
    """启动 Node.js 后端作为子进程（server/server.js）"""
    try:
        server_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
        node_script = os.path.join(server_dir, 'server.js')
        if not os.path.exists(node_script):
            logger.warning(f"未找到 Node 后端: {node_script}，跳过自动启动")
            return None

        logger.info('⏳ 启动 Node.js 后端 (server/server.js)...')
        proc = subprocess.Popen(
            ['node', 'server.js'],
            cwd=server_dir,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            bufsize=1,
            universal_newlines=True
        )

        def _log_pipe():
            assert proc.stdout is not None
            for line in proc.stdout:
                logger.info(f"[node] {line.rstrip()}")

        threading.Thread(target=_log_pipe, daemon=True).start()

        # 等待健康检查就绪（最多 20 秒）
        deadline = time.time() + 20
        while time.time() < deadline:
            try:
                r = requests.get(f"{NODE_BASE_URL}/api/health", timeout=1)
                if r.status_code == 200:
                    logger.info('✅ Node.js 后端健康检查通过')
                    break
            except Exception:
                time.sleep(0.5)
        else:
            logger.warning('⚠️ Node.js 后端未在预期时间内就绪，但继续运行')

        def _cleanup():
            if proc and proc.poll() is None:
                logger.info('🛑 关闭 Node.js 后端进程...')
                try:
                    proc.terminate()
                    try:
                        proc.wait(timeout=5)
                    except subprocess.TimeoutExpired:
                        proc.kill()
                except Exception as e:
                    logger.warning(f'关闭 Node 进程失败: {e}')

        atexit.register(_cleanup)
        return proc
    except FileNotFoundError:
        logger.warning('未安装 node，跳过自动启动 Node 后端')
        return None


def _proxy_request(to_url: str):
    """将当前 Flask 请求反向代理到指定 URL（支持二进制/表单/JSON）。"""
    # 复制请求头，去除与转发冲突的头
    excluded = {'host', 'content-length', 'accept-encoding', 'connection'}
    headers = {k: v for k, v in request.headers.items() if k.lower() not in excluded}

    try:
        upstream = requests.request(
            method=request.method,
            url=to_url,
            params=request.args,
            data=request.get_data(),
            headers=headers,
            cookies=request.cookies,
            allow_redirects=False,
            stream=True,
            timeout=60
        )

        def generate():
            for chunk in upstream.iter_content(chunk_size=8192):
                if chunk:
                    yield chunk

        resp_headers = [(k, v) for k, v in upstream.headers.items() if k.lower() not in {'content-encoding', 'transfer-encoding', 'connection'}]
        return Response(generate(), status=upstream.status_code, headers=resp_headers)
    except requests.RequestException as e:
        logger.error(f'❌ 反向代理失败: {e}')
        return jsonify({'error': 'proxy_failed', 'message': str(e)}), 502


@app.route('/api/<path:path>', methods=['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'])
def proxy_api(path: str):
    """将 /api/* 请求转发到 Node.js 后端，客户端只需访问本服务端口。"""
    if path == 'ocr/upload':
        view = app.view_functions.get('api_ocr_upload')
        if view:
            return view()
    target = f"{NODE_BASE_URL}/api/{path}"
    return _proxy_request(target)


# 直接由 Flask 提供 /uploads 静态资源（等价于 Node 静态目录）
UPLOADS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'uploads'))
OCR_UPLOAD_DIR = os.path.join(UPLOADS_DIR, 'ocr')
os.makedirs(OCR_UPLOAD_DIR, exist_ok=True)

_cnocr_model = None
_cnocr_lock = threading.Lock()

# YOLOv8 标签检测模型
_yolo_model = None
_yolo_lock = threading.Lock()
YOLO_WEIGHTS_PATH = os.path.join(os.path.dirname(__file__), '..', 'xm', 'best.pt')
YOLO_CONF_THRESHOLD = 0.15  # 置信度阈值
YOLO_IOU_THRESHOLD = 0.45  # IoU 阈值，用于 NMS
YOLO_IMG_SIZE = 1280  # 推理图像尺寸，越大精度越高但速度越慢

# ODmodel 标签分割模型（server/ODmodel）
ODMODEL_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'ODmodel'))
_od_yolo_model = None
_od_yolo_lock = threading.Lock()


def get_cnocr_model() -> CnOcr:
    global _cnocr_model
    if _cnocr_model is None:
        with _cnocr_lock:
            if _cnocr_model is None:
                _cnocr_model = CnOcr()
    return _cnocr_model


def get_yolo_model():
    """获取 YOLOv8 标签检测模型（懒加载）。"""
    global _yolo_model
    if _yolo_model is None:
        with _yolo_lock:
            if _yolo_model is None:
                if not TORCH_AVAILABLE:
                    logger.warning("⚠️ PyTorch 未安装，YOLOv8 标签检测功能不可用")
                    return None
                if not CV2_AVAILABLE:
                    logger.warning("⚠️ OpenCV 未安装，YOLOv8 标签检测功能不可用")
                    return None
                try:
                    from ultralytics import YOLO
                    weights_path = os.path.abspath(YOLO_WEIGHTS_PATH)
                    if not os.path.exists(weights_path):
                        logger.warning(f"⚠️ YOLOv8 模型文件不存在: {weights_path}，将跳过标签检测")
                        return None
                    _yolo_model = YOLO(weights_path)
                    logger.info(f"✅ YOLOv8 标签检测模型加载成功: {weights_path}")
                except Exception as e:
                    logger.error(f"❌ YOLOv8 模型加载失败: {e}")
                    return None
    return _yolo_model


def rectify_and_crop_label(bgr, polygon):
    """矫正和裁剪标签区域（从 xm/OCR.py 移植）。"""
    poly = np.array(polygon, dtype=np.int32)
    rect = cv2.minAreaRect(poly.astype(np.float32))
    (cx, cy), (rw, rh), theta = rect
    if rw < 1 or rh < 1:
        x, y, ww, hh = cv2.boundingRect(poly)
        return bgr[y : y + hh, x : x + ww].copy()
    box = cv2.boxPoints(rect)
    dst_w, dst_h = (int(max(rw, rh)), int(min(rw, rh)))
    s = box.sum(axis=1)
    diff = np.diff(box, axis=1).ravel()
    tl = box[np.argmin(s)]
    br = box[np.argmax(s)]
    tr = box[np.argmin(diff)]
    bl = box[np.argmax(diff)]
    src = np.array([tl, tr, br, bl], dtype=np.float32)
    if rw < rh:
        dst = np.array([[0, 0], [dst_h, 0], [dst_h, dst_w], [0, dst_w]], dtype=np.float32)
        warped = cv2.warpPerspective(bgr, cv2.getPerspectiveTransform(src, dst), (int(dst_h), int(dst_w)))
    else:
        dst = np.array([[0, 0], [dst_w, 0], [dst_w, dst_h], [0, dst_h]], dtype=np.float32)
        warped = cv2.warpPerspective(bgr, cv2.getPerspectiveTransform(src, dst), (int(dst_w), int(dst_h)))
    if warped.shape[0] > warped.shape[1]:
        warped = cv2.rotate(warped, cv2.ROTATE_90_CLOCKWISE)
    return warped


def preprocess_image_for_detection(img):
    """
    图像预处理，提高检测精度。
    包括：对比度增强、去噪、锐化等。
    """
    if img is None:
        return None
    
    # 转换为 LAB 色彩空间进行对比度增强
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    
    # 对 L 通道进行 CLAHE (对比度受限的自适应直方图均衡化)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    l_enhanced = clahe.apply(l)
    
    # 合并通道
    lab_enhanced = cv2.merge([l_enhanced, a, b])
    enhanced = cv2.cvtColor(lab_enhanced, cv2.COLOR_LAB2BGR)
    
    # 轻微去噪（保持边缘）
    denoised = cv2.bilaterlFilter(enhanced, 5, 50, 50)
    
    return denoised


def detect_and_crop_labels(image_path: str) -> list:
    """
    使用 YOLOv8 检测标签区域并裁剪。
    返回裁剪后的图像数组（numpy 数组列表）。
    如果检测失败或模型不可用，返回空列表。
    """
    yolo_model = get_yolo_model()
    if yolo_model is None:
        return []
    
    if not CV2_AVAILABLE:
        return []
    
    try:
        # 读取图像
        img = cv2.imread(image_path, cv2.IMREAD_COLOR)
        if img is None:
            logger.warning(f"⚠️ 无法读取图像: {image_path}")
            return []
        
        original_h, original_w = img.shape[:2]
        
        # 图像预处理（提高检测精度）
        preprocessed_img = preprocess_image_for_detection(img)
        temp_preprocessed_path = None
        if preprocessed_img is not None:
            # 保存预处理后的图像到临时文件
            temp_preprocessed_path = os.path.join(OCR_UPLOAD_DIR, f"preprocessed_{uuid4().hex}.jpg")
            cv2.imwrite(temp_preprocessed_path, preprocessed_img)
            inference_source = temp_preprocessed_path
        else:
            inference_source = image_path
        
        try:
            # YOLOv8 推理（使用优化的参数）
            results = yolo_model.predict(
                source=inference_source,
                conf=YOLO_CONF_THRESHOLD,
                iou=YOLO_IOU_THRESHOLD,
                imgsz=YOLO_IMG_SIZE,
                verbose=False,
                agnostic_nms=False,  # 不使用类别无关的 NMS
                max_det=5,  # 最多检测 5 个目标（最终只保留2个最佳区域）
            )
        finally:
            # 清理临时预处理图像
            if temp_preprocessed_path and os.path.exists(temp_preprocessed_path):
                try:
                    os.remove(temp_preprocessed_path)
                except Exception:
                    pass
        
        if not results:
            logger.debug("YOLOv8 未检测到任何标签区域")
            return []
        
        result = results[0]
        if result.masks is None or result.masks.xy is None or len(result.masks.xy) == 0:
            logger.debug("YOLOv8 未检测到分割掩码")
            return []
        
        # 获取置信度和边界框信息（用于过滤和排序）
        confidences = []
        boxes = []
        if hasattr(result, 'boxes') and result.boxes is not None:
            if hasattr(result.boxes, 'conf'):
                confidences = result.boxes.conf.cpu().numpy().tolist()
            if hasattr(result.boxes, 'xyxy'):
                boxes = result.boxes.xyxy.cpu().numpy().tolist()
        
        # 组合掩码、置信度和边界框信息
        mask_data = []
        for idx, seg in enumerate(result.masks.xy):
            poly = np.array(seg, dtype=np.int32)
            
            # 计算掩码面积（用于过滤太小的区域）
            mask_area = cv2.contourArea(poly)
            img_area = original_h * original_w
            area_ratio = mask_area / img_area if img_area > 0 else 0
            
            # 过滤太小的区域（小于图像面积的 0.5%）
            if area_ratio < 0.005:
                logger.debug(f"跳过过小的检测区域（面积占比: {area_ratio:.2%}）")
                continue
            
            # 获取置信度
            conf = confidences[idx] if idx < len(confidences) else 0.5
            
            # 获取边界框（用于计算宽高比和 IoU）
            box = boxes[idx] if idx < len(boxes) else None
            aspect_ratio = None
            if box:
                box_w = box[2] - box[0]
                box_h = box[3] - box[1]
                aspect_ratio = max(box_w, box_h) / min(box_w, box_h) if min(box_w, box_h) > 0 else 1
            
            mask_data.append({
                'polygon': poly,
                'confidence': conf,
                'area_ratio': area_ratio,
                'aspect_ratio': aspect_ratio,
                'box': box,
                'index': idx,
            })
        
        if not mask_data:
            logger.debug("所有检测区域都被过滤（太小）")
            return []
        
        # 按置信度降序排序（优先处理高置信度的检测）
        mask_data.sort(key=lambda x: x['confidence'], reverse=True)
        
        # 过滤重叠区域（使用 IoU 去除高度重叠的检测）
        # 只保留2个最佳的非重叠区域（对应无痛胃镜和无痛肠镜）
        def calculate_iou(box1, box2):
            """计算两个边界框的 IoU"""
            if box1 is None or box2 is None:
                return 0.0
            x1_min, y1_min, x1_max, y1_max = box1
            x2_min, y2_min, x2_max, y2_max = box2
            
            # 计算交集
            inter_x_min = max(x1_min, x2_min)
            inter_y_min = max(y1_min, y2_min)
            inter_x_max = min(x1_max, x2_max)
            inter_y_max = min(y1_max, y2_max)
            
            if inter_x_max <= inter_x_min or inter_y_max <= inter_y_min:
                return 0.0
            
            inter_area = (inter_x_max - inter_x_min) * (inter_y_max - inter_y_min)
            box1_area = (x1_max - x1_min) * (y1_max - y1_min)
            box2_area = (x2_max - x2_min) * (y2_max - y2_min)
            union_area = box1_area + box2_area - inter_area
            
            return inter_area / union_area if union_area > 0 else 0.0
        
        # 选择最多2个非重叠的最佳区域
        selected_masks = []
        iou_threshold = 0.3  # IoU 阈值，超过此值认为是重叠
        
        for mask_info in mask_data:
            if len(selected_masks) >= 2:
                break
            
            # 检查是否与已选择的区域重叠
            is_overlapping = False
            for selected in selected_masks:
                iou = calculate_iou(mask_info['box'], selected['box'])
                if iou > iou_threshold:
                    is_overlapping = True
                    logger.debug(f"跳过重叠区域（IoU: {iou:.2f}）")
                    break
            
            if not is_overlapping:
                selected_masks.append(mask_info)
        
        # 如果只检测到1个区域，尝试降低 IoU 阈值或接受更多区域
        if len(selected_masks) < 2 and len(mask_data) > len(selected_masks):
            logger.info(f"只检测到 {len(selected_masks)} 个非重叠区域，尝试选择最佳2个区域")
            # 直接选择置信度最高的2个
            selected_masks = mask_data[:2]
        
        mask_data = selected_masks
        
        # 裁剪所有检测到的标签区域（使用原始图像，不是预处理后的）
        cropped_labels = []
        for mask_info in mask_data:
            try:
                poly = mask_info['polygon']
                rectified = rectify_and_crop_label(img, poly)
                
                # 验证裁剪结果
                if rectified is not None and rectified.size > 0:
                    h, w = rectified.shape[:2]
                    # 过滤太小的裁剪结果（小于 50x50 像素）
                    if h >= 50 and w >= 50:
                        cropped_labels.append(rectified)
                    else:
                        logger.debug(f"跳过过小的裁剪结果: {w}x{h}")
            except Exception as e:
                logger.warning(f"裁剪标签区域时出错: {e}")
                continue
        
        if len(cropped_labels) > 0:
            conf_range = f"{mask_data[0]['confidence']:.2f}"
            if len(mask_data) > 1:
                conf_range += f" - {mask_data[-1]['confidence']:.2f}"
            logger.info(f"✅ YOLOv8 检测到 {len(cropped_labels)} 个标签区域（预期2个：无痛胃镜、无痛肠镜，置信度: {conf_range}）")
            
            # 如果检测到的区域数量不是2个，给出提示
            if len(cropped_labels) != 2:
                logger.warning(f"⚠️ 检测到 {len(cropped_labels)} 个区域，预期为2个（无痛胃镜、无痛肠镜）")
        else:
            logger.debug("YOLOv8 检测到区域但裁剪结果为空")
        
        return cropped_labels
    except Exception as e:
        logger.error(f"❌ YOLOv8 标签检测失败: {e}")
        import traceback
        logger.error(traceback.format_exc())
        return []


def _od_latest_best_pt(project_root: Path) -> Optional[Path]:
    """查找 ODmodel 目录下最新的 best.pt 权重文件。"""
    try:
        manual = project_root / "weights" / "best.pt"
        if manual.exists():
            return manual
        runs_segment = project_root / "runs" / "segment"
        cands = list(runs_segment.glob("**/weights/best.pt"))
        if not cands:
            return None
        return max(cands, key=lambda p: p.stat().st_mtime)
    except Exception:
        return None


def get_od_yolo_model():
    """获取 ODmodel YOLO 标签分割模型（懒加载，基于 server/ODmodel）。"""
    global _od_yolo_model
    if _od_yolo_model is None:
        with _od_yolo_lock:
            if _od_yolo_model is None:
                if not TORCH_AVAILABLE:
                    logger.warning("⚠️ PyTorch 未安装，ODmodel 标签分割功能不可用")
                    return None
                if not CV2_AVAILABLE:
                    logger.warning("⚠️ OpenCV 未安装，ODmodel 标签分割功能不可用")
                    return None
                try:
                    from ultralytics import YOLO
                    root = Path(ODMODEL_DIR)
                    weights = _od_latest_best_pt(root)
                    if weights is None or not weights.exists():
                        logger.warning(f"⚠️ 未找到 ODmodel 权重文件: {root}")
                        return None
                    _od_yolo_model = YOLO(str(weights))
                    logger.info(f"✅ ODmodel YOLO 模型加载成功: {weights}")
                except Exception as e:
                    logger.error(f"❌ ODmodel YOLO 模型加载失败: {e}")
                    return None
    return _od_yolo_model


def _od_crop_with_padding(bgr, polygon, pad: int = 20):
    poly = np.array(polygon, dtype=np.int32)
    h, w = bgr.shape[:2]
    x, y, ww, hh = cv2.boundingRect(poly)
    x1 = max(0, x - pad)
    y1 = max(0, y - pad)
    x2 = min(w, x + ww + pad)
    y2 = min(h, y + hh + pad)
    return bgr[y1:y2, x1:x2].copy()


def run_od_label_segmentation(image_path: str):
    """使用 ODmodel 对整张图进行标签分割，返回用于 OCR 的图像 (ndarray)。

    - 如果检测到多个标签区域，则按宽度对齐后纵向拼接。
    - 如果未检测到任何区域，则返回原始图像。
    - 如果模型或权重不可用，则返回 None（调用方需回退到原图）。
    """
    if not CV2_AVAILABLE:
        return None

    od_model = get_od_yolo_model()
    if od_model is None:
        return None

    try:
        img = cv2.imread(image_path, cv2.IMREAD_COLOR)
        if img is None:
            logger.warning(f"⚠️ ODmodel 无法读取图像: {image_path}")
            return None

        res = od_model.predict(source=image_path, conf=0.15, verbose=False)[0]
        crops = []
        if res.masks is not None and res.masks.xy is not None:
            for seg in res.masks.xy:
                poly = np.array(seg, dtype=np.int32)
                crop = _od_crop_with_padding(img, poly, pad=20)
                if crop is not None and crop.size > 0:
                    crops.append(crop)

        if crops:
            max_w = max(c.shape[1] for c in crops)
            resized = []
            for c in crops:
                if c.shape[1] != max_w:
                    scale = max_w / float(c.shape[1])
                    new_h = int(round(c.shape[0] * scale))
                    c = cv2.resize(c, (max_w, new_h), interpolation=cv2.INTER_CUBIC)
                resized.append(c)
            concat_img = np.vstack(resized)
            logger.info(f"✅ ODmodel 生成 {len(crops)} 个裁剪区域并拼接用于 OCR")
            return concat_img
        else:
            logger.info("ℹ️ ODmodel 未检测到标签区域，直接使用原始图像进行 OCR")
            return img
    except Exception as e:
        logger.error(f"❌ ODmodel 标签分割失败: {e}")
        return None

@app.route('/uploads/<path:filename>', methods=['GET'])
def serve_uploads(filename: str):
    return send_from_directory(UPLOADS_DIR, filename)

# ==================== 工具函数（从 Node 端口过来） ====================

def extract_name_from_responses(responses: dict) -> str | None:
    if not isinstance(responses, dict):
        return None
    name_fields = [
        'name', '姓名', 'patient-name', 'user-name', 'userName', 'fullName',
        '用户姓名', '填写人', '联系人', 'contact-name', 'applicant-name', '申请人姓名'
    ]
    for field in name_fields:
        value = responses.get(field)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return None

def sanitize_name(name: str) -> str:
    import re
    name = re.sub(r'[<>:"/\\|?*]', '', name)
    name = re.sub(r'[^\u4e00-\u9fa5\w\s]', '', name)
    name = re.sub(r'\s+', '-', name).strip()
    return name[:20]

def generate_survey_identifier(survey_title: str, survey_id: str, timestamp: float | None = None, responses: dict | None = None) -> str:
    import time as _t
    if timestamp is None:
        timestamp = _t.time()
    base_name = ''
    if responses:
        extracted = extract_name_from_responses(responses)
        if extracted:
            base_name = sanitize_name(extracted)
    if not base_name:
        import re
        clean_title = re.sub(r'[^\u4e00-\u9fa5\w\s]', '', survey_title or '')
        clean_title = re.sub(r'\s+', '-', clean_title).strip() or '问卷调查'
        base_name = clean_title
    date_str = time.strftime('%Y%m%d', time.localtime(timestamp))
    if survey_id and survey_id not in ('sample-survey', 'medical-survey-001'):
        return f"{base_name}-{date_str}"
    return f"{base_name}-{date_str}"

def generate_file_safe_identifier(survey_title: str, survey_id: str, dt: float | None = None, responses: dict | None = None) -> str:
    import re, time as _t
    ident = generate_survey_identifier(survey_title, survey_id, (_t.time() if dt is None else dt), responses)
    ident = re.sub(r'[<>:"/\\|?*]', '', ident)
    ident = re.sub(r'\s+', '-', ident)
    return ident[:100]

def get_survey_title_from_id(survey_id: str) -> str:
    survey_title_map = {
        'sample-survey': '医疗健康调查问卷',
        'medical-survey-001': '医疗健康调查问卷',
        'health-survey': '健康状况调查',
        'customer-feedback': '客户反馈调查',
        'employee-satisfaction': '员工满意度调查',
        'product-evaluation': '产品评估问卷',
        'service-quality': '服务质量调查'
    }
    if survey_id in survey_title_map:
        return survey_title_map[survey_id]
    import re
    if re.search(r'[\u4e00-\u9fa5]', survey_id or '') or '-' in (survey_id or ''):
        return re.sub(r'-\d{8}$', '', survey_id)
    return '问卷调查'

def generate_unique_submission_id(survey_title: str, survey_id: str, uuid_str: str, responses: dict | None = None) -> str:
    name_prefix = generate_file_safe_identifier(survey_title, survey_id, None, responses)
    short_uuid = (uuid_str or '').split('-')[0]
    return f"{name_prefix}-{short_uuid}"

# ==================== 纯 Python 版 /api/surveys 提交 ====================

REQUIRED_FIELDS = {
    'sample-survey': ['patient-name', 'age', 'gender', 'medical-history', 'current-symptoms', 'additional-notes'],
    'medical-survey-001': ['patient-name', 'age', 'gender', 'medical-history', 'current-symptoms', 'additional-notes']
}

def _validate_required_fields(survey_id: str, responses: dict):
    required = REQUIRED_FIELDS.get(survey_id, [])
    missing = []
    for field in required:
        value = responses.get(field)
        if not value or (isinstance(value, str) and not value.strip()):
            missing.append(field)
    return missing

@app.route('/api/surveys', methods=['POST'])
def api_surveys_submit():
    if mongo_db is None:
        return jsonify({'error': 'database not configured'}), 500
    try:
        data = request.get_json(silent=True) or {}
        survey_id = data.get('surveyId')
        responses = data.get('responses') or {}
        photos = data.get('photos') or []
        metadata = data.get('metadata') or {}
        survey_number = data.get('surveyNumber')

        ocr_file_ids = metadata.pop('ocrfileIds', [])
        if isinstance(ocr_file_ids, str):
            ocr_file_ids = [token.strip() for token in ocr_file_ids.split(',') if token.strip()]
        elif not isinstance(ocr_file_ids, (list, tuple)):
            ocr_file_ids = []

        if not survey_id or not isinstance(responses, dict):
            return jsonify({'error': '缺少必需字段', 'details': 'surveyId和responses是必需的'}), 400

        missing = _validate_required_fields(survey_id, responses)
        if missing:
            return jsonify({'error': '必填字段验证失败', 'details': f"以下字段为必填项：{', '.join(missing)}", 'missingFields': missing}), 400

        if survey_number:
            import re
            if not re.match(r'^\d{11}$', str(survey_number)):
                return jsonify({'error': '问卷编号格式无效', 'details': '问卷编号必须是11位数字（YYYYMMDD + 3位序号）'}), 400

        submission_uuid = str(uuid4())
        survey_title = get_survey_title_from_id(survey_id)
        submission_id = generate_unique_submission_id(survey_title, survey_id, submission_uuid, responses)

        processed_photos = []
        import re, base64
        for photo in photos:
            if isinstance(photo, dict) and photo.get('dataUrl') and photo.get('id') and photo.get('questionId'):
                m = re.match(r'^data:([A-Za-z-+/]+);base64,(.+)$', photo['dataUrl'])
                if not m: continue
                mime_type, b64 = m.group(1), m.group(2)
                buffer = base64.b64decode(b64)
                ext = (mime_type.split('/')[-1] or 'jpg').lower()
                safe_identifier = generate_file_safe_identifier(survey_title, survey_id, None, responses)
                filename = f"{safe_identifier}_{photo['id']}_{int(time.time()*1000)}.{ext}"
                os.makedirs(UPLOADS_DIR, exist_ok=True)
                file_path = os.path.join(UPLOADS_DIR, filename)
                with open(file_path, 'wb') as f:
                    f.write(buffer)
                photo_data = {
                    'id': photo['id'],
                    'questionId': photo['questionId'],
                    'filename': filename,
                    'originalName': f"photo_{photo['id']}",
                    'mimeType': mime_type,
                    'size': len(buffer),
                    'url': f"/uploads/{filename}",
                    'uploadedAt': datetime.utcnow(),
                    'metadata': {
                        'width': photo.get('width'),
                        'height': photo.get('height'),
                        'format': ext
                    }
                }
                processed_photos.append(photo_data)
                # 写入独立 Photo 集合
                mongo_db['photos'].insert_one({
                    **photo_data,
                    'surveySubmissionId': submission_id,
                    'storage': { 'type': 'local', 'path': file_path }
                })

        linked_ocr_file_ids = []
        linked_object_ids = []
        for token in ocr_file_ids:
            try:
                object_id = ObjectId(token)
            except Exception:
                logger.warning(f'无效的 OCR 文件 ID: {token}')
                continue
            doc = mongo_db['ocrfiles'].find_one({'_id': object_id})
            if not doc:
                continue
            linked_object_ids.append(object_id)
            readable_id = doc.get('ocrFileId')
            if readable_id:
                linked_ocr_file_ids.append(readable_id)

        # 写入 SurveyResponse
        survey_doc = {
            'surveyId': survey_id,
            'submissionId': submission_id,
            'surveyNumber': survey_number,
            'responses': responses,
            'photos': processed_photos,
            'ocrFileIds': linked_ocr_file_ids,  # Custom readable OCR file IDs
            'metadata': {
                **metadata,
                'submissionTime': datetime.utcnow(),
                'ipAddress': request.remote_addr,
                'userAgent': request.headers.get('User-Agent')
            },
            'status': 'submitted',
            'tags': [],
            'notes': None,
            'createdAt': datetime.utcnow(),
            'updatedAt': datetime.utcnow()
        }
        mongo_db['surveyresponses'].insert_one(survey_doc)

        if linked_object_ids:
            mongo_db['ocrfiles'].update_many(
                {'_id': {'$in': linked_object_ids}},
                {'$set': {'surveySubmissionId': submission_id, 'linkedAt': datetime.utcnow()}}
            )
        print(jsonify({
            'success': True,
            'submissionId': submission_id,
            'surveyNumber': survey_number,
            'message': '问卷提交成功',
            'data': {
                'submissionId': submission_id,
                'surveyNumber': survey_number,
                'photoCount': len(processed_photos),
                'submittedAt': survey_doc['createdAt'].isoformat()
            }
        }))
        return jsonify({
            'success': True,
            'submissionId': submission_id,
            'surveyNumber': survey_number,
            'message': '问卷提交成功',
            'data': {
                'submissionId': submission_id,
                'surveyNumber': survey_number,
                'photoCount': len(processed_photos),
                'submittedAt': survey_doc['createdAt'].isoformat()
            }
        }), 201
    except Exception as e:
        logger.error(f'问卷提交失败: {e}')
        return jsonify({'error': '问卷提交失败', 'message': str(e)}), 500

# ==================== 纯 Python版 /api/surveys 列表、详情、状态、删除、统计 ====================

def _to_jsonable(doc: dict, exclude_fields: set | None = None):
    if doc is None:
        return None
    out = {}
    for k, v in doc.items():
        if exclude_fields and k in exclude_fields:
            continue
        if k == '_id':
            out[k] = str(v)
        elif isinstance(v, dict):
            out[k] = _to_jsonable(v, None)
        elif isinstance(v, list):
            out[k] = [(_to_jsonable(i, None) if isinstance(i, dict) else (str(i) if hasattr(i, 'isoformat') else i)) for i in v]
        else:
            try:
                out[k] = v.isoformat() if hasattr(v, 'isoformat') else v
            except Exception:
                out[k] = v
    return out

def _is_valid_objectid(s: str) -> bool:
    import re
    return bool(re.fullmatch(r"[0-9a-fA-F]{24}", s or ''))

@app.route('/api/surveys', methods=['GET'])
def api_surveys_list():
    if mongo_db is None:
        return jsonify({'error': 'database not configured'}), 500
    try:
        q = request.args
        page = int(q.get('page', 1))
        limit = int(q.get('limit', 10))
        survey_id = q.get('surveyId')
        status = q.get('status')
        start_date = q.get('startDate')
        end_date = q.get('endDate')
        sort_by = q.get('sortBy', 'createdAt')
        sort_order = -1 if q.get('sortOrder', 'desc') == 'desc' else 1

        query = {}
        if survey_id:
            query['surveyId'] = survey_id
        if status:
            query['status'] = status
        if start_date or end_date:
            query['createdAt'] = {}
            if start_date:
                query['createdAt']['$gte'] = datetime.fromisoformat(start_date)
            if end_date:
                query['createdAt']['$lte'] = datetime.fromisoformat(end_date)
            if not query['createdAt']:
                query.pop('createdAt', None)

        skip = (page - 1) * limit

        total = mongo_db['surveyresponses'].count_documents(query)
        cursor = mongo_db['surveyresponses'].find(query, projection={'responses': 0}).sort([(sort_by, sort_order)]).skip(skip).limit(limit)
        items = [_to_jsonable(doc) for doc in cursor]

        total_pages = (total + limit - 1) // limit
        has_next = page < total_pages
        has_prev = page > 1

        return jsonify({
            'success': True,
            'data': items,
            'pagination': {
                'currentPage': page,
                'totalPages': total_pages,
                'totalItems': total,
                'itemsPerPage': limit,
                'hasNextPage': has_next,
                'hasPrevPage': has_prev
            }
        })
    except Exception as e:
        logger.error(f'获取问卷列表失败: {e}')
        return jsonify({'error': '获取问卷列表失败', 'message': str(e)}), 500

@app.route('/api/surveys/<id>', methods=['GET'])
def api_surveys_detail(id: str):
    if mongo_db is None:
        return jsonify({'error': 'database not configured'}), 500
    try:
        col = mongo_db['surveyresponses']
        if _is_valid_objectid(id):
            doc = col.find_one({'_id': ObjectId(id)})
        else:
            doc = col.find_one({'submissionId': id})
        if not doc:
            return jsonify({'error': '问卷不存在', 'message': '未找到指定的问卷记录'}), 404
        return jsonify({'success': True, 'data': _to_jsonable(doc)})
    except Exception as e:
        logger.error(f'获取问卷详情失败: {e}')
        return jsonify({'error': '获取问卷详情失败', 'message': str(e)}), 500

@app.route('/api/surveys/<id>/status', methods=['PATCH'])
def api_surveys_status(id: str):
    if mongo_db is None:
        return jsonify({'error': 'database not configured'}), 500
    try:
        body = request.get_json(silent=True) or {}
        status = body.get('status')
        notes = body.get('notes', None)
        if not status:
            return jsonify({'error': '缺少状态参数'}), 400
        query = {'_id': ObjectId(id)} if _is_valid_objectid(id) else {'submissionId': id}
        update = {'$set': {'status': status, 'updatedAt': datetime.utcnow()}}
        if notes is not None:
            update['$set']['notes'] = notes
        doc = mongo_db['surveyresponses'].find_one_and_update(query, update, return_document=ReturnDocument.AFTER)
        if not doc:
            return jsonify({'error': '问卷不存在'}), 404
        return jsonify({'success': True, 'data': _to_jsonable(doc), 'message': '状态更新成功'})
    except Exception as e:
        logger.error(f'更新问卷状态失败: {e}')
        return jsonify({'error': '更新问卷状态失败', 'message': str(e)}), 500

@app.route('/api/surveys/<id>', methods=['DELETE'])
def api_surveys_delete(id: str):
    if mongo_db is None:
        return jsonify({'error': 'database not configured'}), 500
    try:
        col = mongo_db['surveyresponses']
        query = {'_id': ObjectId(id)} if _is_valid_objectid(id) else {'submissionId': id}
        doc = col.find_one(query)
        if not doc:
            return jsonify({'error': '问卷不存在'}), 404

        # 删除相关照片文件（来自嵌入 photos）
        for p in (doc.get('photos') or []):
            try:
                fp = os.path.join(UPLOADS_DIR, p.get('filename', ''))
                if os.path.exists(fp):
                    os.remove(fp)
            except Exception as fe:
                logger.warning(f'删除照片文件失败: {fe}')

        # 删除独立 Photo 集合文件与记录
        photos_col = mongo_db['photos']
        for p in photos_col.find({'surveySubmissionId': doc.get('submissionId')}):
            try:
                storage = p.get('storage') or {}
                path = storage.get('path')
                if path and os.path.exists(path):
                    os.remove(path)
            except Exception as fe:
                logger.warning(f'删除独立照片文件失败: {fe}')
        photos_col.delete_many({'surveySubmissionId': doc.get('submissionId')})

        # 删除问卷记录
        col.delete_one(query)
        return jsonify({'success': True, 'message': '问卷删除成功'})
    except Exception as e:
        logger.error(f'删除问卷失败: {e}')
        return jsonify({'error': '删除问卷失败', 'message': str(e)}), 500

@app.route('/api/surveys/stats', methods=['GET'])
def api_surveys_stats():
    if mongo_db is None:
        return jsonify({'error': 'database not configured'}), 500
    try:
        sr = mongo_db['surveyresponses']
        photos = mongo_db['photos']
        # surveys统计
        agg = list(sr.aggregate([
            { '$group': {
                '_id': None,
                'totalSubmissions': { '$sum': 1 },
                'totalPhotos': { '$sum': { '$size': { '$ifNull': ['$photos', []] } } },
                'avgPhotosPerSubmission': { '$avg': { '$size': { '$ifNull': ['$photos', []] } } },
                'latestSubmission': { '$max': '$createdAt' },
                'oldestSubmission': { '$min': '$createdAt' }
            }}
        ]))
        surveys_stats = agg[0] if agg else {}
        # photos统计
        photo_stats_agg = list(photos.aggregate([
            { '$match': { 'status': { '$ne': 'deleted' } } },
            { '$group': {
                '_id': None,
                'totalPhotos': { '$sum': 1 },
                'totalSize': { '$sum': '$size' },
                'avgSize': { '$avg': '$size' },
                'maxSize': { '$max': '$size' },
                'minSize': { '$min': '$size' }
            }}
        ]))
        photo_stats = photo_stats_agg[0] if photo_stats_agg else {}
        # 最近30天上传统计
        start_date = datetime.utcnow() - timedelta(days=30)
        upload_stats = list(photos.aggregate([
            { '$match': { 'uploadedAt': { '$gte': start_date }, 'status': { '$ne': 'deleted' } } },
            { '$group': {
                '_id': { 'year': { '$year': '$uploadedAt' }, 'month': { '$month': '$uploadedAt' }, 'day': { '$dayOfMonth': '$uploadedAt' } },
                'count': { '$sum': 1 },
                'totalSize': { '$sum': '$size' }
            }},
            { '$sort': { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
        ]))

        return jsonify({
            'success': True,
            'data': {
                'surveys': surveys_stats or {
                    'totalSubmissions': 0,
                    'totalPhotos': 0,
                    'avgPhotosPerSubmission': 0,
                    'latestSubmission': None,
                    'oldestSubmission': None
                },
                'photos': photo_stats or {
                    'totalPhotos': 0,
                    'totalSize': 0,
                    'avgSize': 0,
                    'maxSize': 0,
                    'minSize': 0
                },
                'uploads': upload_stats
            }
        })
    except Exception as e:
        logger.error(f'获取统计信息失败: {e}')
        return jsonify({'error': '获取统计信息失败', 'message': str(e)}), 500


@app.route('/api/ocr/upload', methods=['POST'])
def api_ocr_upload():
    """接收前端上传的图片并通过本地 CnOCR 识别文本。
    先使用 YOLOv8 检测标签区域，对裁剪后的区域进行 OCR，提高识别准确率。
    """
    if mongo_db is None:
        return jsonify({'success': False, 'error': 'database not configured'}), 500

    if 'image' not in request.files:
        return jsonify({'success': False, 'error': '缺少图片文件'}), 400

    image = request.files['image']
    if not image or image.filename == '':
        return jsonify({'success': False, 'error': '图片文件无效'}), 400

    filename_root, ext = os.path.splitext(image.filename)
    ext = ext.lower() or '.jpg'
    if not ext.startswith('.'):  # ensure proper format
        ext = f'.{ext}'

    unique_name = f"ocr_{uuid4().hex}{ext}"
    safe_name = secure_filename(unique_name)
    file_path = os.path.join(OCR_UPLOAD_DIR, safe_name)

    try:
        os.makedirs(OCR_UPLOAD_DIR, exist_ok=True)
        image.save(file_path)

        # 使用 ODmodel 标签分割模型对图像进行预处理
        inference_path = file_path
        seg_path = os.path.join(OCR_UPLOAD_DIR, f"odseg_{safe_name}")
        
        od_img = run_od_label_segmentation(file_path)
        if od_img is not None:
            # 保存分割/拼接后的图像到临时文件，用于 OCR
            try:
                cv2.imwrite(seg_path, od_img)
                inference_path = seg_path
                logger.info(f"使用 ODmodel 预处理后的图像进行 OCR: {seg_path}")
            except Exception as e:
                logger.warning(f"保存 ODmodel 预处理图像失败，回退到原始图像: {e}")
                seg_path = None

        ocr_model = get_cnocr_model()

        ocr_raw = ocr_model.ocr(inference_path)

        serializable_results = []
        for item in ocr_raw:
            if isinstance(item, dict):
                converted = {}
                for key, value in item.items():
                    if hasattr(value, 'tolist'):
                        converted[key] = value.tolist()
                    elif hasattr(value, 'item'):
                        converted[key] = value.item()
                    else:
                        converted[key] = value
                serializable_results.append(converted)
            else:
                serializable_results.append(item)

        text_lines = []
        for entry in serializable_results:
            text = entry.get('text') if isinstance(entry, dict) else None
            if text:
                text_lines.append(str(text))
        raw_text = '\n'.join(text_lines)

        structured = parse_ocr_text(raw_text, serializable_results)

        file_size = os.path.getsize(file_path)
        image_url = f"/uploads/ocr/{safe_name}"

        # If ODmodel produced a segmented image, also record its URL
        segmented_url = None
        if seg_path:
            try:
                seg_filename = os.path.basename(seg_path)
                segmented_url = f"/uploads/ocr/{seg_filename}"
            except Exception:
                segmented_url = None

        # Generate a readable OCR file ID
        ocr_file_id_readable = f"OCR_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}_{uuid4().hex[:8].upper()}"

        ocr_doc = {
            'ocrFileId': ocr_file_id_readable,  # Custom readable ID
            'filename': safe_name,
            'originalName': image.filename,
            'mimeType': image.mimetype or 'image/jpeg',
            'size': file_size,
            'url': image_url,
            'path': file_path,
            # Segmented (ODmodel) image information, if available
            'segmentedPath': seg_path,
            'segmentedUrl': segmented_url,
            'results': serializable_results,
            'rawText': raw_text,
            'fields': structured.get('fields', {}),
            'extras': structured.get('extras', {}),
            'surveySubmissionId': None,  # Will be set when linked to a survey
            'linkedAt': None,
            'createdAt': datetime.utcnow(),
            'clientIp': request.remote_addr,
            'userAgent': request.headers.get('User-Agent')
        }

        insert_result = mongo_db['ocrfiles'].insert_one(ocr_doc)
        ocr_file_id = str(insert_result.inserted_id)  # MongoDB ObjectId

        response_data = {
            'rawText': raw_text,
            'fields': structured.get('fields', {}),
            'extras': structured.get('extras', {}),
            'lines': structured.get('lines', []),
            'results': serializable_results,
            'ocrFileId': ocr_file_id,  # MongoDB ObjectId
            'ocrFileIdReadable': ocr_file_id_readable,  # Custom readable ID
            'image': {
                'filename': safe_name,
                'url': image_url,
                'originalName': image.filename,
                'size': file_size
            }
        }

        # 清理临时的 OD 分割图像

        return jsonify({'success': True, 'data': response_data})
    except Exception as e:
        logger.error(f'OCR 识别失败: {e}')
        return jsonify({'success': False, 'error': 'OCR 识别失败', 'details': str(e)}), 500


# ==================== /api/photos 端点 ====================

def _gen_photo_id() -> str:
    return f"photo_{int(time.time()*1000)}_{uuid4().hex[:9]}"

@app.route('/api/photos/upload', methods=['POST'])
def api_photos_upload():
    if mongo_db is None:
        return jsonify({'error': 'database not configured'}), 500
    try:
        survey_submission_id = request.form.get('surveySubmissionId')
        question_id = request.form.get('questionId')
        if not survey_submission_id or not question_id:
            return jsonify({'error': '缺少必需参数', 'details': 'surveySubmissionId和questionId是必需的'}), 400

        files = request.files.getlist('photos')
        if not files:
            return jsonify({'error': '没有上传文件'}), 400

        os.makedirs(UPLOADS_DIR, exist_ok=True)
        uploaded = []
        for file in files:
            try:
                if not (file.mimetype or '').startswith('image/'):
                    continue
                name, ext = os.path.splitext(file.filename or '')
                unique_suffix = f"{int(time.time()*1000)}-{uuid4().hex[:8]}"
                filename = f"photo-{unique_suffix}{ext or '.jpg'}"
                dest_path = os.path.join(UPLOADS_DIR, filename)
                file.save(dest_path)

                photo_doc = {
                    'id': _gen_photo_id(),
                    'surveySubmissionId': survey_submission_id,
                    'questionId': question_id,
                    'filename': filename,
                    'originalName': file.filename,
                    'mimeType': file.mimetype,
                    'size': os.path.getsize(dest_path),
                    'url': f"/uploads/{filename}",
                    'thumbnail': None,
                    'metadata': {
                        'mimeType': file.mimetype,
                        'size': os.path.getsize(dest_path)
                    },
                    'storage': {
                        'type': 'local',
                        'path': dest_path
                    },
                    'status': 'processed',
                    'uploadedAt': pymongo.datetime.datetime.utcnow()
                }
                mongo_db['photos'].insert_one(photo_doc)
                uploaded.append(_to_jsonable(photo_doc))
            except Exception as pe:
                logger.error(f'处理照片失败: {pe}')
                try:
                    if os.path.exists(dest_path):
                        os.remove(dest_path)
                except Exception:
                    pass

        return jsonify({'success': True, 'message': f'成功上传 {len(uploaded)} 张照片', 'data': uploaded}), 201
    except Exception as e:
        logger.error(f'照片上传失败: {e}')
        # 清理已保存的文件不可逆，略
        return jsonify({'error': '照片上传失败', 'message': str(e)}), 500

@app.route('/api/photos', methods=['GET'])
def api_photos_list():
    if mongo_db is None:
        return jsonify({'error': 'database not configured'}), 500
    try:
        q = request.args
        survey_submission_id = q.get('surveySubmissionId')
        question_id = q.get('questionId')
        page = int(q.get('page', 1))
        limit = int(q.get('limit', 20))
        sort_by = q.get('sortBy', 'uploadedAt')
        sort_order = -1 if q.get('sortOrder', 'desc') == 'desc' else 1

        query = { 'status': { '$ne': 'deleted' } }
        if survey_submission_id:
            query['surveySubmissionId'] = survey_submission_id
        if question_id:
            query['questionId'] = question_id

        skip = (page - 1) * limit
        total = mongo_db['photos'].count_documents(query)
        cursor = mongo_db['photos'].find(query).sort([(sort_by, sort_order)]).skip(skip).limit(limit)
        items = [_to_jsonable(doc) for doc in cursor]
        total_pages = (total + limit - 1) // limit
        return jsonify({
            'success': True,
            'data': items,
            'pagination': {
                'currentPage': page,
                'totalPages': total_pages,
                'totalItems': total,
                'itemsPerPage': limit,
                'hasNextPage': page < total_pages,
                'hasPrevPage': page > 1
            }
        })
    except Exception as e:
        logger.error(f'获取照片列表失败: {e}')
        return jsonify({'error': '获取照片列表失败', 'message': str(e)}), 500

@app.route('/api/photos/<pid>', methods=['GET'])
def api_photos_detail(pid: str):
    if mongo_db is None:
        return jsonify({'error': 'database not configured'}), 500
    try:
        doc = mongo_db['photos'].find_one({ 'id': pid, 'status': { '$ne': 'deleted' } })
        if not doc:
            return jsonify({'error': '照片不存在'}), 404
        return jsonify({'success': True, 'data': _to_jsonable(doc)})
    except Exception as e:
        logger.error(f'获取照片详情失败: {e}')
        return jsonify({'error': '获取照片详情失败', 'message': str(e)}), 500

@app.route('/api/photos/<pid>', methods=['DELETE'])
def api_photos_delete(pid: str):
    if mongo_db is None:
        return jsonify({'error': 'database not configured'}), 500
    try:
        doc = mongo_db['photos'].find_one({ 'id': pid })
        if not doc:
            return jsonify({'error': '照片不存在'}), 404
        # 软删除
        mongo_db['photos'].update_one({ 'id': pid }, { '$set': { 'status': 'deleted', 'deletedAt': datetime.utcnow() } })
        # 可选删除实际文件
        delete_files = (request.args.get('deleteFiles') == 'true')
        if delete_files:
            try:
                storage = doc.get('storage') or {}
                if storage.get('path') and os.path.exists(storage['path']):
                    os.remove(storage['path'])
                if doc.get('thumbnail'):
                    thumb_path = os.path.join(UPLOADS_DIR, os.path.basename(doc['thumbnail']))
                    if os.path.exists(thumb_path):
                        os.remove(thumb_path)
            except Exception as fe:
                logger.warning(f'删除文件失败: {fe}')
        return jsonify({'success': True, 'message': '照片删除成功'})
    except Exception as e:
        logger.error(f'删除照片失败: {e}')
        return jsonify({'error': '删除照片失败', 'message': str(e)}), 500

@app.route('/api/photos', methods=['DELETE'])
def api_photos_batch_delete():
    if mongo_db is None:
        return jsonify({'error': 'database not configured'}), 500
    try:
        body = request.get_json(silent=True) or {}
        ids = body.get('ids') or []
        delete_files = bool(body.get('deleteFiles', False))
        if not ids:
            return jsonify({'error': '请提供要删除的照片ID列表'}), 400
        photos = list(mongo_db['photos'].find({ 'id': { '$in': ids } }))
        if not photos:
            return jsonify({'error': '没有找到要删除的照片'}), 404
        mongo_db['photos'].update_many({ 'id': { '$in': ids } }, { '$set': { 'status': 'deleted', 'deletedAt': datetime.utcnow() } })
        if delete_files:
            for p in photos:
                try:
                    storage = p.get('storage') or {}
                    if storage.get('path') and os.path.exists(storage['path']):
                        os.remove(storage['path'])
                    if p.get('thumbnail'):
                        thumb_path = os.path.join(UPLOADS_DIR, os.path.basename(p['thumbnail']))
                        if os.path.exists(thumb_path):
                            os.remove(thumb_path)
                except Exception as fe:
                    logger.warning(f'删除文件失败: {fe}')
        return jsonify({'success': True, 'message': f'成功删除 {len(photos)} 张照片'})
    except Exception as e:
        logger.error(f'批量删除照片失败: {e}')
        return jsonify({'error': '批量删除照片失败', 'message': str(e)}), 500

# ==================== /api/admin 端点 ====================

@app.route('/admin/login', methods=['GET', 'POST'])
def admin_login_view():
    if request.method == 'POST':
        username = request.form.get('username', '').strip()
        password = request.form.get('password', '').strip()
        if admin_login(username, password):
            session['admin_authenticated'] = True
            session['admin_username'] = username
            flash('登录成功', 'success')
            next_url = request.args.get('next')
            if next_url and next_url.startswith('/'):
                return redirect(next_url)
            return redirect(url_for('admin_dashboard'))
        flash('账号或密码错误', 'error')
        return render_template('admin/login.html', error='账号或密码错误'), 401
    if is_admin_authenticated():
        return redirect(url_for('admin_dashboard'))
    return render_template('admin/login.html')


@app.route('/admin/logout', methods=['POST'])
def admin_logout():
    admin_logout_user()
    flash('已退出登录', 'success')
    return redirect(url_for('admin_login_view'))


@app.route('/admin')
def admin_index_redirect():
    if not is_admin_authenticated():
        return redirect(url_for('admin_login_view'))
    return redirect(url_for('admin_dashboard'))


@app.route('/admin/dashboard')
def admin_dashboard():
    if not is_admin_authenticated():
        return redirect(url_for('admin_login_view', next=request.url))

    try:
        data_block = _get_dashboard_data()
    except Exception:
        flash('加载仪表盘失败', 'error')
        data_block = {}

    overview = data_block.get('overview') if isinstance(data_block, dict) else None
    recent = data_block.get('recent_submissions', []) if isinstance(data_block, dict) else []
    status_dist = data_block.get('status_distribution', []) if isinstance(data_block, dict) else []
    photo_type = data_block.get('photo_type_distribution', []) if isinstance(data_block, dict) else []

    recent_summaries = []
    if isinstance(recent, list) and recent:
        for item in recent:
            try:
                date = datetime(item['_id']['year'], item['_id']['month'], item['_id']['day'])
                recent_summaries.append({
                    'date': date,
                    'count': item.get('count', 0),
                    'photoCount': item.get('photoCount', 0)
                })
            except Exception:
                continue

    return render_template(
        'admin/dashboard.html',
        overview=overview,
        recent=recent_summaries,
        status_dist=status_dist,
        photo_type=photo_type,
        admin_name=session.get('admin_username')
    )


@app.route('/api/admin/dashboard', methods=['GET'])
def api_admin_dashboard():
    try:
        data = _get_dashboard_data()
        return jsonify({'success': True, 'data': data})
    except RuntimeError as e:
        return jsonify({'error': str(e)}), 500
    except Exception as e:
        logger.error(f'获取仪表板数据失败: {e}')
        return jsonify({'error': '获取仪表板数据失败', 'message': str(e)}), 500


@app.route('/admin/surveys', methods=['GET', 'POST'])
def admin_surveys():
    if not is_admin_authenticated():
        return redirect(url_for('admin_login_view', next=request.url))

    if request.method == 'POST':
        action = request.form.get('action')
        ids = request.form.getlist('submissionIds')
        if action == 'updateStatus':
            status = request.form.get('status')
            notes = request.form.get('notes')
            count = _update_surveys_status(ids, status, notes)
            flash(f'已更新 {count} 条问卷状态', 'success')
        elif action == 'delete':
            delete_files = request.form.get('deleteFiles') == 'on'
            count = _delete_surveys(ids, delete_files)
            flash(f'已删除 {count} 条问卷', 'success')
        elif action == 'addTags':
            tags = [t.strip() for t in (request.form.get('tags') or '').split(',') if t.strip()]
            count = _add_tags_to_surveys(ids, tags)
            flash(f'已更新 {count} 条问卷的标签', 'success')
        else:
            flash('不支持的操作', 'error')
        return redirect(url_for('admin_surveys'))

    page = int(request.args.get('page', 1))
    limit = int(request.args.get('limit', 20))
    filters = {
        'status': request.args.get('status', 'all'),
        'start_date': request.args.get('startDate'),
        'end_date': request.args.get('endDate'),
        'search': request.args.get('search'),
        'sort_by': request.args.get('sortBy', 'createdAt'),
        'sort_order': request.args.get('sortOrder', 'desc')
    }

    try:
        data = _query_admin_surveys(page=page, limit=limit, **filters)
    except Exception as e:
        logger.error(f'加载问卷列表失败: {e}')
        flash('加载问卷列表失败', 'error')
        data = {
            'items': [],
            'pagination': {
                'current_page': 1,
                'items_per_page': limit,
                'total_items': 0,
                'total_pages': 1,
                'has_next': False,
                'has_prev': False
            },
            'status_counts': [],
            'filters': filters
        }

    return render_template(
        'admin/surveys.html',
        surveys=data['items'],
        pagination=data['pagination'],
        status_counts=data['status_counts'],
        filters=data['filters'],
        admin_name=session.get('admin_username')
    )

@app.route('/admin/surveys/<submission_id>', methods=['GET', 'POST'])
def admin_survey_detail(submission_id: str):
    if not is_admin_authenticated():
        return redirect(url_for('admin_login_view', next=request.url))

    if request.method == 'POST':
        action = request.form.get('action')
        if action == 'updateStatus':
            status = request.form.get('status')
            notes = request.form.get('notes')
            _update_surveys_status([submission_id], status, notes)
            flash('状态已更新', 'success')
        elif action == 'addTag':
            tag = request.form.get('tag')
            if tag:
                _add_tags_to_surveys([submission_id], [tag])
                flash('标签已添加', 'success')
        elif action == 'delete':
            delete_files = request.form.get('deleteFiles') == 'on'
            _delete_surveys([submission_id], delete_files)
            flash('问卷已删除', 'success')
            return redirect(url_for('admin_surveys'))
        else:
            flash('不支持的操作', 'error')
        return redirect(url_for('admin_survey_detail', submission_id=submission_id))

    try:
        result = _get_admin_survey_detail(submission_id)
        if not result:
            flash('问卷不存在', 'error')
            return redirect(url_for('admin_surveys'))

        survey, photos = result
        return render_template(
            'admin/survey_detail.html',
            survey=survey,
            photos=photos,
            admin_name=session.get('admin_username')
        )
    except Exception as e:
        logger.error(f'加载问卷详情失败: {e}')
        flash('加载问卷详情失败', 'error')
        return redirect(url_for('admin_surveys'))

@app.route('/api/admin/surveys', methods=['GET'])
def api_admin_surveys_list():
    if mongo_db is None:
        return jsonify({'error': 'database not configured'}), 500
    try:
        q = request.args
        page = int(q.get('page', 1))
        limit = int(q.get('limit', 20))
        status = q.get('status')
        start_date = q.get('startDate')
        end_date = q.get('endDate')
        search = q.get('search')
        sort_by = q.get('sortBy', 'createdAt')
        sort_order = -1 if q.get('sortOrder', 'desc') == 'desc' else 1

        query = {}
        if status and status != 'all':
            query['status'] = status
        if start_date or end_date:
            query['createdAt'] = {}
            if start_date:
                query['createdAt']['$gte'] = datetime.fromisoformat(start_date)
            if end_date:
                query['createdAt']['$lte'] = datetime.fromisoformat(end_date)
            if not query['createdAt']:
                query.pop('createdAt', None)
        if search:
            query['$or'] = [
                { 'surveyNumber': { '$regex': search, '$options': 'i' } },
                { 'submissionId': { '$regex': search, '$options': 'i' } },
                { 'metadata.ipAddress': { '$regex': search, '$options': 'i' } },
                { 'notes': { '$regex': search, '$options': 'i' } }
            ]

        skip = (page - 1) * limit
        total = mongo_db['surveyresponses'].count_documents(query)
        cursor = mongo_db['surveyresponses'].find(query).sort([(sort_by, sort_order)]).skip(skip).limit(limit)
        
        # 处理数据格式，使其与模板一致
        items = []
        for doc in cursor:
            # 先处理 datetime 字段（在 _to_jsonable 之前）
            submission_id = doc.get('submissionId')
            created_at = doc.get('createdAt')
            
            # 转换为 JSON 格式
            doc_json = _to_jsonable(doc)
            
            # 计算照片数量（从独立的 photos 集合中查询，更准确）
            if submission_id:
                photo_count = mongo_db['photos'].count_documents({
                    'surveySubmissionId': submission_id,
                    'status': {'$ne': 'deleted'}
                })
                doc_json['photoCount'] = photo_count
            else:
                # 如果 submissionId 不存在，使用文档中的 photos 数组
                doc_json['photoCount'] = len(doc.get('photos') or [])
            
            # 添加调查标题
            doc_json['surveyTitle'] = get_survey_title_from_id(doc.get('surveyId'))
            
            # 格式化创建时间（使用原始文档中的 datetime，而不是转换后的字符串）
            if created_at:
                # 处理 BSON datetime 和 Python datetime
                if hasattr(created_at, 'strftime'):
                    # 是 datetime 对象（Python datetime 或 BSON datetime）
                    doc_json['createdAtDisplay'] = created_at.strftime('%Y-%m-%d %H:%M:%S')
                elif isinstance(created_at, str):
                    # 已经是字符串（来自 _to_jsonable 转换）
                    try:
                        # 尝试解析 ISO 格式字符串
                        dt = datetime.fromisoformat(created_at.replace('Z', '+00:00'))
                        doc_json['createdAtDisplay'] = dt.strftime('%Y-%m-%d %H:%M:%S')
                    except Exception:
                        doc_json['createdAtDisplay'] = created_at
                else:
                    doc_json['createdAtDisplay'] = str(created_at)
            else:
                doc_json['createdAtDisplay'] = ''
            
            # 提取元数据
            meta = doc.get('metadata') or {}
            doc_json['ipAddress'] = meta.get('ipAddress') or ''
            doc_json['userAgent'] = meta.get('userAgent') or ''
            items.append(doc_json)
        
        total_pages = (total + limit - 1) // limit
        return jsonify({
            'success': True,
            'data': items,
            'pagination': {
                'currentPage': page,
                'totalPages': total_pages,
                'totalItems': total,
                'itemsPerPage': limit,
                'hasNextPage': page < total_pages,
                'hasPrevPage': page > 1
            }
        })
    except Exception as e:
        logger.error(f'获取问卷列表失败: {e}')
        return jsonify({'error': '获取问卷列表失败', 'message': str(e)}), 500

@app.route('/api/admin/surveys/<id>', methods=['GET'])
def api_admin_surveys_detail(id: str):
    if mongo_db is None:
        return jsonify({'error': 'database not configured'}), 500
    try:
        col = mongo_db['surveyresponses']
        if _is_valid_objectid(id):
            doc = col.find_one({'_id': ObjectId(id)})
        else:
            doc = col.find_one({'submissionId': id})
        if not doc:
            return jsonify({'error': '问卷不存在', 'message': '未找到指定的问卷记录'}), 404
        photos = list(mongo_db['photos'].find({ 'surveySubmissionId': doc.get('submissionId'), 'status': { '$ne': 'deleted' } }).sort([('uploadedAt', 1)]))
        return jsonify({'success': True, 'data': { **_to_jsonable(doc), 'detailedPhotos': [_to_jsonable(p) for p in photos] }})
    except Exception as e:
        logger.error(f'获取问卷详情失败: {e}')
        return jsonify({'error': '获取问卷详情失败', 'message': str(e)}), 500

@app.route('/api/admin/surveys/batch', methods=['POST'])
def api_admin_surveys_batch():
    if mongo_db is None:
        return jsonify({'error': 'database not configured'}), 500
    try:
        body = request.get_json(silent=True) or {}
        action = body.get('action')
        ids = body.get('ids') or []
        data = body.get('data') or {}
        if not action or not ids:
            return jsonify({'error': '请提供操作类型和问卷ID列表'}), 400
        col = mongo_db['surveyresponses']
        result = None
        if action == 'updateStatus':
            status = data.get('status')
            if not status:
                return jsonify({'error': '请提供新的状态'}), 400
            res = col.update_many({ 'submissionId': { '$in': ids } }, { '$set': { 'status': status, 'notes': data.get('notes'), 'updatedAt': datetime.utcnow() } })
            result = { 'modifiedCount': res.modified_count }
        elif action == 'delete':
            surveys_to_delete = list(col.find({ 'submissionId': { '$in': ids } }))
            # 删除相关照片文件
            for survey in surveys_to_delete:
                for p in (survey.get('photos') or []):
                    try:
                        fp = os.path.join(UPLOADS_DIR, p.get('filename', ''))
                        if os.path.exists(fp): os.remove(fp)
                    except Exception as fe:
                        logger.warning(f'删除照片文件失败: {fe}')
            # 删除独立照片记录与文件
            photos_col = mongo_db['photos']
            for p in photos_col.find({ 'surveySubmissionId': { '$in': ids } }):
                try:
                    storage = p.get('storage') or {}
                    if storage.get('path') and os.path.exists(storage['path']): os.remove(storage['path'])
                except Exception as fe:
                    logger.warning(f'删除文件失败: {fe}')
            photos_col.delete_many({ 'surveySubmissionId': { '$in': ids } })
            del_res = col.delete_many({ 'submissionId': { '$in': ids } })
            result = { 'deletedCount': del_res.deleted_count }
        elif action == 'addTags':
            tags = data.get('tags')
            if not tags or not isinstance(tags, list):
                return jsonify({'error': '请提供标签列表'}), 400
            res = col.update_many({ 'submissionId': { '$in': ids } }, { '$addToSet': { 'tags': { '$each': tags } }, '$set': { 'updatedAt': datetime.utcnow() } })
            result = { 'modifiedCount': res.modified_count }
        else:
            return jsonify({'error': '不支持的操作类型'}), 400
        return jsonify({ 'success': True, 'message': f"批量操作完成，影响 {result.get('modifiedCount', result.get('deletedCount', 0))} 条记录", 'data': result })
    except Exception as e:
        logger.error(f'批量操作失败: {e}')
        return jsonify({'error': '批量操作失败', 'message': str(e)}), 500

@app.route('/api/admin/export', methods=['GET'])
def api_admin_export():
    if mongo_db is None:
        return jsonify({'error': 'database not configured'}), 500
    try:
        from urllib.parse import quote
        import csv
        import io
        import zipfile
        import shutil
        
        fmt = request.args.get('format', 'json')
        include_photos = request.args.get('includePhotos', 'false').lower() == 'true'
        start_date = request.args.get('startDate')
        end_date = request.args.get('endDate')
        status = request.args.get('status')
        
        query = {}
        if status and status != 'all':
            query['status'] = status
        if start_date or end_date:
            query['createdAt'] = {}
            if start_date:
                query['createdAt']['$gte'] = datetime.fromisoformat(start_date)
            if end_date:
                query['createdAt']['$lte'] = datetime.fromisoformat(end_date)
            if not query['createdAt']:
                query.pop('createdAt', None)
        surveys = list(mongo_db['surveyresponses'].find(query).sort([('createdAt', -1)]))

        timestamp = datetime.utcnow()
        filename = generate_file_safe_identifier('问卷调查导出', 'export', None, None)
        
        # CSV格式导出
        if fmt == 'csv':
            output = io.StringIO()
            # 扩展的中文字段名（包含问卷回答详细字段）
            fieldnames = [
                '问卷编号', '提交ID', '问卷ID', '状态', '照片数量', '提交时间', 'IP地址', '备注',
                # 基本信息
                '姓名', '性别', '年龄', '身高', '体重',
                # 个人史
                '是否吸烟', '是否饮酒', '是否刷舌苔',
                # 家族史
                '胃癌家族史', '家族成员详情',
                # 既往史
                '癌症史', '慢性疾病', '幽门螺杆菌',
                # 呼气收集
                '气体收集', '气体收集备注',
                # 数据录入
                '医院名称', '录入人', '数据准确性'
            ]
            writer = csv.DictWriter(output, fieldnames=fieldnames)
            writer.writeheader()
            
            # 中英文翻译映射
            translations = {
                # 性别
                'male': '男', 'female': '女', 'other': '其他',
                # 状态
                'submitted': '已提交', 'reviewed': '已审核', 'archived': '已归档',
                # 吸烟状态
                'yes-current': '是，当前吸烟', 'current': '当前吸烟',
                'no-quit': '否，已戒烟', 'quit': '已戒烟',
                'never': '从不', 'no': '否', 'yes': '是',
                # 幽门螺杆菌/医学状态
                'positive': '阳性', 'negative': '阴性', 'cured': '已治愈',
                'unknown': '未知', 'not-tested': '未检测',
                # 疾病名称
                'gastric-cancer': '胃癌', 'esophageal-cancer': '食管癌',
                'diabetes': '糖尿病', 'hypertension': '高血压',
                'heart-disease': '心脏病', 'coronary-heart-disease': '冠心病',
                'liver-disease': '肝病', 'kidney-disease': '肾病',
                # 数据准确性
                'confirm': '确认', 'verified': '已验证', 'unverified': '未验证',
                # 其他常见值
                'none': '无', '无': '无'
            }
            
            def translate(value):
                """翻译英文值为中文"""
                if value is None or value == '':
                    return ''
                value_str = str(value).strip()
                # 尝试直接翻译
                if value_str in translations:
                    return translations[value_str]
                # 尝试小写翻译
                if value_str.lower() in translations:
                    return translations[value_str.lower()]
                # 返回原值
                return value_str
            
            for s in surveys:
                responses = s.get('responses', {})
                
                # 处理数组类型字段（如慢性疾病多选）
                def format_field(value):
                    if isinstance(value, list):
                        # 翻译列表中的每个值
                        translated_list = [translate(v) for v in value]
                        return ', '.join(translated_list)
                    elif isinstance(value, dict):
                        return str(value)
                    else:
                        # 翻译单个值
                        return translate(value) if value is not None else ''
                
                writer.writerow({
                    '问卷编号': s.get('surveyNumber', ''),
                    '提交ID': s.get('submissionId', ''),
                    '问卷ID': s.get('surveyId', ''),
                    '状态': translate(s.get('status', '')),
                    '照片数量': len(s.get('photos') or []),
                    '提交时间': (s.get('createdAt').isoformat() if s.get('createdAt') else ''),
                    'IP地址': ((s.get('metadata') or {}).get('ipAddress') or ''),
                    '备注': s.get('notes', ''),
                    # 基本信息
                    '姓名': format_field(responses.get('patient-name', responses.get('name', ''))),
                    '性别': format_field(responses.get('gender', '')),
                    '年龄': format_field(responses.get('age', '')),
                    '身高': format_field(responses.get('height', '')),
                    '体重': format_field(responses.get('weight', '')),
                    # 个人史
                    '是否吸烟': format_field(responses.get('smoking-status', '')),
                    '是否饮酒': format_field(responses.get('drinking-status', '')),
                    '是否刷舌苔': format_field(responses.get('tongue-brushing', '')),
                    # 家族史
                    '胃癌家族史': format_field(responses.get('gastric-cancer-family-history', '')),
                    '家族成员详情': format_field(responses.get('family-member-details', '')),
                    # 既往史
                    '癌症史': format_field(responses.get('cancer-history', '')),
                    '慢性疾病': format_field(responses.get('chronic-disease', '')),
                    '幽门螺杆菌': format_field(responses.get('helicobacter-pylori', '')),
                    # 呼气收集
                    '气体收集': format_field(responses.get('gas-collection', '')),
                    '气体收集备注': format_field(responses.get('gas-collection-notes', '')),
                    # 数据录入
                    '医院名称': format_field(responses.get('hospital-name', '')),
                    '录入人': format_field(responses.get('data-entry-person', '')),
                    '数据准确性': format_field(responses.get('data-accuracy', ''))
                })
            
            csv_content = output.getvalue()
            
            # 如果需要包含图片，创建ZIP包
            if include_photos:
                zip_buffer = io.BytesIO()
                with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zip_file:
                    # 添加CSV文件
                    zip_file.writestr(f'{filename}.csv', csv_content.encode('utf-8-sig'))  # 使用BOM让Excel正确识别
                    
                    # 添加图片文件
                    photos_added = 0
                    for s in surveys:
                        survey_number = s.get('surveyNumber', s.get('submissionId', ''))
                        photos = s.get('photos', [])
                        
                        for idx, photo in enumerate(photos):
                            photo_filename = photo.get('filename', '')
                            if photo_filename:
                                photo_path = os.path.join(UPLOADS_DIR, photo_filename)
                                if os.path.exists(photo_path):
                                    # 在ZIP中创建：photos/问卷编号/照片文件名
                                    arcname = f'photos/{survey_number}/{photo_filename}'
                                    zip_file.write(photo_path, arcname)
                                    photos_added += 1
                    
                    # 添加说明文件
                    readme = f"""问卷调查数据导出包
                    
导出时间: {timestamp.isoformat()}
问卷数量: {len(surveys)}
照片数量: {photos_added}

文件结构:
- {filename}.csv: 问卷数据（CSV格式，使用UTF-8编码）
- photos/: 照片文件夹
  - [问卷编号]/: 每个问卷的照片文件夹
    - [照片文件]: 原始照片文件
"""
                    zip_file.writestr('README.txt', readme)
                
                zip_buffer.seek(0)
                resp = Response(zip_buffer.getvalue(), mimetype='application/zip')
                encoded_filename = quote(f'{filename}_含图片.zip')
                resp.headers['Content-Disposition'] = f"attachment; filename*=UTF-8''{encoded_filename}"
                return resp
            else:
                # 只返回CSV
                resp = Response(csv_content.encode('utf-8-sig'), mimetype='text/csv; charset=utf-8')
                encoded_filename = quote(f'{filename}.csv')
                resp.headers['Content-Disposition'] = f"attachment; filename*=UTF-8''{encoded_filename}"
                return resp
        
        # JSON格式导出
        else:
            payload = {
                'exportedAt': timestamp.isoformat(),
                'totalRecords': len(surveys),
                'data': [_to_jsonable(s) for s in surveys]
            }
            
            if include_photos:
                # JSON + 图片打包
                zip_buffer = io.BytesIO()
                with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zip_file:
                    # 添加JSON文件
                    import json
                    json_str = json.dumps(payload, ensure_ascii=False, indent=2)
                    zip_file.writestr(f'{filename}.json', json_str)
                    
                    # 添加图片
                    photos_added = 0
                    for s in surveys:
                        survey_number = s.get('surveyNumber', s.get('submissionId', ''))
                        photos = s.get('photos', [])
                        
                        for photo in photos:
                            photo_filename = photo.get('filename', '')
                            if photo_filename:
                                photo_path = os.path.join(UPLOADS_DIR, photo_filename)
                                if os.path.exists(photo_path):
                                    arcname = f'photos/{survey_number}/{photo_filename}'
                                    zip_file.write(photo_path, arcname)
                                    photos_added += 1
                    
                    # 添加说明文件
                    readme = f"""问卷调查数据导出包

导出时间: {timestamp.isoformat()}
问卷数量: {len(surveys)}
照片数量: {photos_added}

文件结构:
- {filename}.json: 问卷数据（JSON格式）
- photos/: 照片文件夹
  - [问卷编号]/: 每个问卷的照片文件夹
    - [照片文件]: 原始照片文件
"""
                    zip_file.writestr('README.txt', readme)
                
                zip_buffer.seek(0)
                resp = Response(zip_buffer.getvalue(), mimetype='application/zip')
                encoded_filename = quote(f'{filename}_含图片.zip')
                resp.headers['Content-Disposition'] = f"attachment; filename*=UTF-8''{encoded_filename}"
                return resp
            else:
                # 只返回JSON
                resp = jsonify(payload)
                encoded_filename = quote(f'{filename}.json')
                resp.headers['Content-Disposition'] = f"attachment; filename*=UTF-8''{encoded_filename}"
                return resp
                
    except Exception as e:
        logger.error(f'导出数据失败: {e}')
        return jsonify({'error': '导出数据失败', 'message': str(e)}), 500

# FARL 全局模型变量
# 注意：舌头分割使用远程 API (http://192.168.1.27:7504)
face_detector = None
face_parser = None
farl_device = None

# ==================== 健康检查 ====================
@app.route('/health', methods=['GET'])
def health():
    """健康检查接口"""
    db_status = 'connected'
    try:
        if mongo_client is None:
            db_status = 'not_configured'
        else:
            mongo_client.admin.command('ping')
            db_status = 'connected'
    except Exception:
        db_status = 'disconnected'
    return jsonify({
        'status': 'ok',
        'service': 'unified-image-segmentation',
        'version': '2.0.0',
        'features': {
            'tongue_segmentation': True,
            'face_segmentation': FARL_AVAILABLE and face_detector is not None
        },
        'database': db_status
    })

# ========== 纯 Python 版 API：/api/health ==========
@app.route('/api/health', methods=['GET'])
def api_health():
    db_status = 'connected'
    try:
        if mongo_client is None:
            db_status = 'not_configured'
        else:
            mongo_client.admin.command('ping')
            db_status = 'connected'
    except Exception:
        db_status = 'disconnected'
    return jsonify({
        'status': 'OK',
        'timestamp': time.strftime('%Y-%m-%dT%H:%M:%S', time.localtime()),
        'uptime': round(time.process_time(), 2),
        'environment': os.environ.get('NODE_ENV', 'development'),
        'database': db_status
    })

# ========== 纯 Python 版 API：/api/segmentation/* 别名 ==========
@app.route('/api/segmentation/face', methods=['POST'])
def api_segmentation_face_alias():
    return segment_face()

# 注意：/api/segmentation/tongue 路由已在 segment_tongue() 函数处定义

# ========== 纯 Python 版 API：/api/surveys/generate-number ==========
@app.route('/api/surveys/generate-number', methods=['POST'])
def api_generate_number():
    if mongo_db is None:
        return jsonify({'success': False, 'error': 'database not configured'}), 500
    try:
        now = time.localtime()
        date_str = f"{now.tm_year:04d}{now.tm_mon:02d}{now.tm_mday:02d}"
        col = mongo_db['surveynumbers']
        doc = col.find_one_and_update(
            {'date': date_str},
            {'$inc': {'counter': 1}, '$set': {'updatedAt': datetime.utcnow()}},
            upsert=True,
            return_document=ReturnDocument.AFTER
        )
        counter = int(doc.get('counter', 1))
        if counter > 999:
            return jsonify({'success': False, 'error': '编号生成失败', 'message': '今日问卷编号已达上限（999个），请联系管理员'}), 429
        survey_number = f"{date_str}{counter:03d}"
        return jsonify({'success': True, 'data': {'surveyNumber': survey_number, 'date': date_str, 'sequence': counter}, 'message': '编号生成成功'})
    except Exception as e:
        logger.error(f'生成编号失败: {e}')
        return jsonify({'success': False, 'error': '编号生成失败', 'message': '系统繁忙，请稍后重试'}), 500

# ==================== FARL 人脸分割功能 ====================

def initialize_farl_models():
    """初始化 FARL 模型"""
    global face_detector, face_parser, farl_device
    
    if not FARL_AVAILABLE:
        raise RuntimeError("FARL 库不可用，请检查安装")
    
    # 检测 CUDA 是否可用
    farl_device = 'cpu' if not torch.cuda.is_available() else 'cuda'
    logger.info(f"FARL 使用设备: {farl_device}")
    
    # 配置项目本地模型路径
    local_model_path = os.path.join(MODEL_DIR, 'face_parsing.farl.celebm.main_ema_181500_jit.pt')
    
    if os.path.exists(local_model_path):
        model_url = [local_model_path]
        logger.info(f"✅ 使用项目本地 FARL 模型: {local_model_path}")
        logger.info(f"✅ 模型文件大小: {os.path.getsize(local_model_path) / 1024 / 1024:.1f} MB")
    else:
        model_url = ['https://github.com/FacePerceiver/facer/releases/download/models-v1/face_parsing.farl.celebm.main_ema_181500_jit.pt']
        logger.warning("⚠️ 本地 FARL 模型未找到，将从网络下载")
    
    # 配置模型设置
    facer.face_parsing.farl.pretrain_settings['celebm/448'] = {
        'url': model_url,
        'matrix_src_tag': 'points',
        'get_matrix_fn': functools.partial(
            get_face_align_matrix,
            target_shape=(448, 448), 
            target_face_scale=0.8
        ),
        'get_grid_fn': functools.partial(
            make_tanh_warp_grid,
            warp_factor=0.0, 
            warped_shape=(448, 448)
        ),
        'get_inv_grid_fn': functools.partial(
            make_inverted_tanh_warp_grid,
            warp_factor=0.0, 
            warped_shape=(448, 448)
        ),
        'label_names': ['background', 'neck', 'face', 'cloth', 'rr', 'lr', 'rb', 'lb', 're',
                        'le', 'nose', 'imouth', 'llip', 'ulip', 'hair',
                        'eyeg', 'hat', 'earr', 'neckl']
    }
    
    # 加载模型
    logger.info("⏳ 正在加载 FARL 模型...")
    face_detector = facer.face_detector('retinaface/resnet50', device=farl_device)
    face_parser = facer.face_parser('farl/celebm/448', device=farl_device)
    logger.info("✅ FARL 模型加载完成")

def extract_face_mask(faces):
    """从 FARL 分割结果中提取人脸掩码（返回单通道 HxW 的 uint8 掩码，0/255）"""
    seg_logits = faces['seg']['logits']  # nfaces x nclasses x h x w
    seg_probs = seg_logits.softmax(dim=1)
    predicted_labels = seg_probs.argmax(dim=1)  # nfaces x h x w (int64)
    
    # 映射为人脸/背景标签（0/1）
    face_label_mapping = {
        'background': 0, 'neck': 0, 'face': 1, 'cloth': 0, 'rr': 0, 'lr': 0,
        'rb': 1, 'lb': 1, 're': 1, 'le': 1, 'nose': 1, 'imouth': 1,
        'llip': 1, 'ulip': 1, 'hair': 0, 'eyeg': 1, 'hat': 0, 'earr': 0, 'neckl': 0
    }
    
    label_names = faces['seg']['label_names']
    # 构建类别索引到 0/1 的查找表，并在同一设备上进行向量化映射
    label_map_list = [face_label_mapping.get(name, 0) for name in label_names]
    label_map = torch.tensor(label_map_list, device=predicted_labels.device, dtype=torch.uint8)

    # 选择第一张人脸（通常只有一张），并根据类别索引进行查表映射
    binary_mask01 = label_map[predicted_labels[0]]  # H x W, 值为 0/1

    # 转换为 0/255 的单通道 uint8 掩码并返回 numpy 数组
    mask_image = (binary_mask01 * 255).to(torch.uint8).cpu().numpy()  # H x W
    return mask_image

@app.route('/segment/face', methods=['POST'])
def segment_face():
    """
    FARL 高精度人脸分割 API
    返回: 透明背景的人脸图片 (PNG)
    """
    try:
        if not FARL_AVAILABLE:
            return jsonify({'error': 'FARL 库不可用，请检查安装'}), 500
        
        if face_detector is None or face_parser is None:
            return jsonify({'error': 'FARL 模型未初始化'}), 500
        
        if 'image' not in request.files:
            return jsonify({'error': '未上传图片'}), 400
        
        file = request.files['image']
        logger.info(f'收到 FARL 人脸分割请求: {file.filename}')
        
        # 读取图片
        input_image = Image.open(file.stream).convert('RGB')
        original_size = input_image.size
        logger.info(f'图片尺寸: {input_image.size}')
        
        # 准备多个尺寸用于检测（如果第一次失败，尝试其他尺寸）
        scales_to_try = []
        
        # 调整尺寸以提高处理速度（提高到2048以保留更多细节）
        max_size = 2048
        resized_image = input_image.copy()
        if max(input_image.size) > max_size:
            resized_image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
            logger.info(f'调整后尺寸: {resized_image.size}')
            scales_to_try.append(('缩放后', resized_image))
            # 如果缩放后仍然很大，也保留原始尺寸作为备选
            if min(original_size) > 1500:
                scales_to_try.append(('原始尺寸', input_image))
        else:
            scales_to_try.append(('原始尺寸', input_image))
        
        # 添加图像增强以提高检测成功率
        from PIL import ImageEnhance
        
        faces = None
        successful_image = None
        image_tensor = None
        
        for scale_name, test_image in scales_to_try:
            logger.info(f'尝试使用{scale_name}图片进行检测: {test_image.size}')
            
            # 图像增强
            enhanced_image = test_image.copy()
            enhancer = ImageEnhance.Contrast(enhanced_image)
            enhanced_image = enhancer.enhance(1.2)  # 增强对比度
            enhancer = ImageEnhance.Brightness(enhanced_image)
            enhanced_image = enhancer.enhance(1.1)  # 略微增加亮度
            
            # 转换为 numpy array
            input_np = np.array(enhanced_image)
            
            # 转换为 tensor
            current_tensor = facer.hwc2bchw(torch.from_numpy(input_np)).to(device=farl_device)
            
            # 检测人脸
            logger.info('🎯 FARL 检测人脸...')
            with torch.inference_mode():
                current_faces = face_detector(current_tensor)
            
            # 添加详细的调试信息
            logger.info(f'检测结果: faces 类型 = {type(current_faces)}')
            if current_faces:
                logger.info(f'faces keys = {current_faces.keys() if hasattr(current_faces, "keys") else "无keys"}')
                if 'rects' in current_faces:
                    logger.info(f'检测到的人脸框数量: {len(current_faces["rects"])}')
                    if len(current_faces['rects']) > 0:
                        logger.info(f'人脸框坐标: {current_faces["rects"]}')
                        # 检查是否有置信度信息
                        if 'scores' in current_faces:
                            logger.info(f'检测置信度: {current_faces["scores"]}')
                        # 检测成功，使用这个尺寸
                        faces = current_faces
                        image_tensor = current_tensor
                        successful_image = enhanced_image
                        input_image = enhanced_image
                        logger.info(f'✅ 使用{scale_name}图片成功检测到人脸')
                        break
            
            logger.warning(f'使用{scale_name}图片未检测到人脸，尝试下一个尺寸...')
        
        if not faces or 'rects' not in faces or len(faces['rects']) == 0:
            logger.error('❌ 所有尝试均未检测到人脸')
            logger.error(f'调试信息 - 原始尺寸: {original_size}')
            logger.error(f'调试信息 - 尝试的尺寸数: {len(scales_to_try)}')
            return jsonify({'error': '未检测到人脸，请确保图片中包含清晰的正面人脸。建议：1) 确保光线充足 2) 人脸正对镜头 3) 避免遮挡'}), 400
        
        logger.info(f'✅ 检测到 {len(faces["rects"])} 个人脸')
        
        # 人脸分割
        logger.info('🎯 FARL 执行人脸分割...')
        with torch.inference_mode():
            faces = face_parser(image_tensor, faces)
        
        # 提取掩码
        mask_image = extract_face_mask(faces)
        
        # 转换掩码为单通道
        if mask_image.ndim == 3:
            mask_single = mask_image[:, :, 0]
        else:
            mask_single = mask_image
        
        # 对掩码进行羽化，使边缘更自然
        mask_single = cv2.GaussianBlur(mask_single, (21, 21), 11)
        
        # 创建 RGBA 图像（透明背景）
        input_np_rgb = np.array(input_image)
        h, w = input_np_rgb.shape[:2]
        
        # 调整掩码大小以匹配输入图像
        if mask_single.shape != (h, w):
            mask_single = cv2.resize(mask_single, (w, h), interpolation=cv2.INTER_LINEAR)
        
        # 创建 RGBA 图像
        result_rgba = np.dstack([input_np_rgb, mask_single])
        output_image = Image.fromarray(result_rgba, 'RGBA')
        
        # 转换为 PNG
        img_io = io.BytesIO()
        output_image.save(img_io, 'PNG', quality=95)
        img_io.seek(0)
        
        logger.info('✅ FARL 人脸分割完成')
        
        return send_file(
            img_io,
            mimetype='image/png',
            as_attachment=False
        )
        
    except Exception as e:
        logger.error(f'❌ FARL 人脸分割失败: {str(e)}')
        import traceback
        logger.error(traceback.format_exc())
        return jsonify({'error': f'分割失败: {str(e)}'}), 500

# ==================== 舌头分割功能（代理到远程 API） ====================

# 远程舌象分割 API 配置
REMOTE_TONGUE_API = 'http://192.168.1.27:7504/pictures/'

@app.route('/segment/tongue', methods=['POST'])
@app.route('/api/segmentation/tongue', methods=['POST'])
def segment_tongue():
    """
    舌头分割 - 代理到远程 API
    远程服务: http://192.168.1.27:7504/pictures/
    """
    try:
        # 获取上传的图像
        if 'image' not in request.files:
            return jsonify({'error': '缺少图像文件'}), 400
        
        file = request.files['image']
        if file.filename == '':
            return jsonify({'error': '未选择文件'}), 400
        
        # 读取图像数据
        image_data = file.read()
        
        logger.info(f'📤 转发舌头分割请求到远程 API: {REMOTE_TONGUE_API}')
        
        # 准备转发到远程 API 的表单数据
        files = {'file': (file.filename or 'tongue.jpg', image_data, file.content_type or 'image/jpeg')}
        
        # 转发请求到远程 API（设置较长的超时时间）
        response = requests.post(
            REMOTE_TONGUE_API,
            files=files,
            timeout=30
        )
        
        # 检查远程 API 响应
        if response.status_code != 200:
            logger.error(f'❌ 远程 API 返回错误: {response.status_code}')
            return jsonify({
                'error': '远程分割服务失败',
                'status': response.status_code,
                'message': response.text[:200]
            }), 502
        
        # 返回远程 API 的响应（假设返回的是图像）
        logger.info('✅ 舌头分割完成，返回结果')
        
        # 直接返回远程 API 的二进制响应
        return Response(
            response.content,
            mimetype=response.headers.get('Content-Type', 'image/png'),
            headers={
                'Content-Disposition': 'inline; filename=segmented_tongue.png'
            }
        )
        
    except requests.exceptions.Timeout:
        logger.error('❌ 远程 API 请求超时')
        return jsonify({
            'error': '远程分割服务超时',
            'message': '请求超时，请稍后重试'
        }), 504
    except requests.exceptions.RequestException as e:
        logger.error(f'❌ 远程 API 请求失败: {e}')
        return jsonify({
            'error': '远程分割服务不可用',
            'message': str(e)
        }), 502
    except Exception as e:
        logger.error(f'❌ 舌头分割失败: {e}')
        import traceback
        logger.error(traceback.format_exc())
        return jsonify({'error': f'分割失败: {str(e)}'}), 500

# ==================== 服务启动 ====================

if __name__ == '__main__':
    logger.info('🚀 启动统一图像分割微服务...')
    logger.info('='*60)
    
    # 注意：舌头分割使用远程 API (http://192.168.1.27:7504)
    # 本地不需要舌头分割相关模型
    
    # 初始化 FARL 模型（人脸分割）
    if FARL_AVAILABLE:
        try:
            logger.info('📦 加载 FARL 人脸分割模型...')
            initialize_farl_models()
        except Exception as e:
            logger.error(f'❌ FARL 模型初始化失败: {str(e)}')
            logger.error('人脸分割功能将不可用')
    else:
        logger.warning('⚠️ FARL 库不可用，人脸分割功能禁用')
    
    # 如仅需纯 Python，可注释下一行以禁用 Node 子进程
    node_proc = None  # start_node_backend()
    
    logger.info('='*60)
    logger.info('✅ 服务启动完成')
    logger.info('📍 端口: 8580')
    logger.info('🔗 健康检查: http://192.168.1.27:8580/health')
    logger.info('🔗 舌头分割: POST http://192.168.1.27:8580/segment/tongue')
    logger.info('🔗 人脸分割: POST http://192.168.1.27:8580/segment/face')
    logger.info('🔗 API 代理: http://192.168.1.27:8580/api/* → Node 5000')
    logger.info('='*60)
    
    # 启动服务
    app.run(
        host='0.0.0.0',
        port=8580,
        debug=False,
        threaded=True
    )
