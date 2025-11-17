# -*- coding: utf-8 -*-
import os
import sys
from pathlib import Path
from typing import List, Optional


def _check_deps():
    missing = []
    try:
        from ultralytics import YOLO  # noqa: F401
    except Exception:
        missing.append("ultralytics")
    try:
        import cv2  # noqa: F401
    except Exception:
        missing.append("opencv-python")
    try:
        import numpy  # noqa: F401
    except Exception:
        missing.append("numpy")
    if missing:
        print("[依赖缺失] 请先安装: \n  pip install " + " ".join(missing), file=sys.stderr)
        raise SystemExit(1)


def write_data_yaml(dataset_root: Path, class_names: List[str], yaml_path: Optional[Path] = None) -> Path:
    dataset_root = dataset_root.resolve()
    if yaml_path is None:
        yaml_path = dataset_root / "data.yaml"

    yaml_text_lines = [
        f"path: {dataset_root}",
        "train: images/train",
        "val: images/val",
        "names:",
    ]
    for name in class_names:
        yaml_text_lines.append(f"  - {name}")

    yaml_path.parent.mkdir(parents=True, exist_ok=True)
    with open(yaml_path, "w", encoding="utf-8") as f:
        f.write("\n".join(yaml_text_lines) + "\n")
    return yaml_path


def ensure_dataset_dirs(dataset_root: Path) -> None:
    """
    确保 YOLO 分割数据集目录存在：
    images/train, images/val, labels/train, labels/val
    不会移动/生成数据，仅创建空目录，便于用户放置数据。
    """
    for sub in [
        "images/train",
        "images/val",
        "labels/train",
        "labels/val",
    ]:
        (dataset_root / sub).mkdir(parents=True, exist_ok=True)


def quick_dataset_report(dataset_root: Path) -> None:
    train_imgs = list((dataset_root / "images/train").glob("**/*"))
    val_imgs = list((dataset_root / "images/val").glob("**/*"))
    train_lbls = list((dataset_root / "labels/train").glob("**/*.txt"))
    val_lbls = list((dataset_root / "labels/val").glob("**/*.txt"))
    print("[数据检查]")
    print(f"  训练图像: {len(train_imgs)} | 训练标注: {len(train_lbls)}")
    print(f"  验证图像: {len(val_imgs)} | 验证标注: {len(val_lbls)}")


def train_segmentation(
    data_yaml: Path,
    pretrained: str = "yolov8n-seg.pt",
    imgsz: int = 640,
    epochs: int = 120,
    batch: int = 8,
    device: Optional[str] = None,
    project: str = "runs/segment",
    name: str = "label-seg",
) -> Path:
    """
    使用 Ultralytics YOLOv8 分割模型进行训练，返回 best.pt 路径。
    """
    from ultralytics import YOLO

    if device is None:
        try:
            import torch
            device = "cuda" if torch.cuda.is_available() else "cpu"
        except Exception:
            device = "cpu"

    print("[训练配置]")
    print(f"  权重: {pretrained}")
    print(f"  数据集: {data_yaml}")
    print(f"  设备: {device} | epoch: {epochs} | imgsz: {imgsz} | batch: {batch}")

    model = YOLO(pretrained)

    # 打印模型参数规模（M）
    try:
        import torch  # noqa: F401
        num_params = sum(p.numel() for p in model.model.parameters())
        print(f"  模型参数: {num_params/1e6:.2f}M")
    except Exception:
        pass

    # 定义回调：每个 epoch 结束打印关键指标
    def _on_fit_epoch_end(trainer):
        try:
            ep = int(getattr(trainer, "epoch", -1))
            lr = None
            try:
                lr = float(trainer.optimizer.param_groups[0]["lr"])  # type: ignore[attr-defined]
            except Exception:
                pass
            metrics = getattr(trainer, "metrics", None)
            msg = f"[Epoch {ep}]"
            if lr is not None:
                msg += f" lr={lr:.6f}"
            if isinstance(metrics, dict):
                # 常见指标键位，存在即打印
                keys = [
                    "train/box_loss", "train/seg_loss", "train/cls_loss", "train/dfl_loss",
                    "metrics/precision(B)", "metrics/recall(B)", "metrics/mAP50(B)", "metrics/mAP50-95(B)",
                    "metrics/mAP50(M)", "metrics/mAP50-95(M)",
                ]
                printed = []
                for k in keys:
                    if k in metrics and metrics[k] is not None:
                        try:
                            printed.append(f"{k.split('/')[-1]}={float(metrics[k]):.4f}")
                        except Exception:
                            pass
                if printed:
                    msg += " " + " ".join(printed)
            print(msg, flush=True)
        except Exception:
            # 打印失败不影响训练
            pass

    # 使用官方接口注册回调，避免将 callbacks 传入 overrides
    try:
        model.add_callback('on_fit_epoch_end', _on_fit_epoch_end)
    except Exception:
        pass

    model.train(
        data=str(data_yaml),
        imgsz=imgsz,
        epochs=epochs,
        batch=batch,
        device=device,
        project=project,
        name=name,
        cache=True,
        patience=30,
        verbose=True,
        # 小数据集建议适度正则化与早停，默认增强已足够
    )

    # 优先从 trainer.save_dir 获取实际运行目录（避免自动追加 label-seg2 等导致路径不一致）
    best = None
    try:
        save_dir = Path(getattr(model.trainer, "save_dir", Path(project) / name))
        cand = save_dir / "weights" / "best.pt"
        if cand.exists():
            best = cand
    except Exception:
        pass

    # 兜底：在 project 下搜索最新的 best.pt
    if best is None:
        try:
            import glob
            candidates = list(Path(project).glob("**/weights/best.pt"))
            if candidates:
                best = max(candidates, key=lambda p: p.stat().st_mtime)
        except Exception:
            pass

    if best is None or not Path(best).exists():
        # 如果仍然找不到，给出清晰错误
        expected = Path(project) / name / "weights" / "best.pt"
        raise FileNotFoundError(f"未找到 best.pt，尝试过: trainer.save_dir 与 {expected}")

    print(f"[完成] 训练完成，best 权重: {best}")
    return Path(best)


def export_models(best_pt: Path, export_dir: Optional[Path] = None) -> None:
    """
    导出 ONNX 与 TFLite（不量化）；若 TFLite 失败（环境限制），仅导出 ONNX。
    """
    from ultralytics import YOLO

    export_dir = export_dir or best_pt.parent
    print(f"[导出] 从 {best_pt} 导出模型到 {export_dir}")
    model = YOLO(str(best_pt))

    # ONNX（含 FP16）
    try:
        onnx_path = model.export(format="onnx", dynamic=True)
        print(f"  ONNX: {onnx_path}")
        try:
            onnx_fp16 = model.export(format="onnx", half=True, dynamic=True)
            print(f"  ONNX-FP16: {onnx_fp16}")
        except Exception as e:
            print(f"  [警告] ONNX FP16 导出失败: {e}")
    except Exception as e:
        print(f"  [警告] ONNX 导出失败: {e}")

    # TFLite（尝试动态量化；环境不满足时忽略）
    try:
        tflite_path = model.export(format="tflite")
        print(f"  TFLite: {tflite_path}")
        try:
            tflite_int8 = model.export(format="tflite", int8=True)
            print(f"  TFLite-INT8: {tflite_int8}")
        except Exception as e:
            print(f"  [提示] TFLite INT8 导出未完成（可后续装 TF/代表集后再试）: {e}")
    except Exception as e:
        print(f"  [警告] TFLite 导出失败（可忽略或后续安装 TensorFlow 再试）: {e}")


def rectify_and_crop(bgr, polygon):
    import numpy as np
    import cv2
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


def demo_predict_and_crop(image_path: Path, weights: Path, out_dir: Optional[Path] = None, conf: float = 0.15) -> None:
    """
    推理一张图像，按照分割掩码裁剪出标签区域并保存。
    每个实例输出一张裁剪 PNG（保留背景透明）。
    """
    from ultralytics import YOLO
    import numpy as np
    import cv2

    image_path = Path(image_path)
    out_dir = out_dir or (image_path.parent / "crops")
    out_dir.mkdir(parents=True, exist_ok=True)

    model = YOLO(str(weights))
    results = model.predict(source=str(image_path), conf=conf, verbose=False)
    if not results:
        print("[推理] 无结果")
        return

    result = results[0]
    img = cv2.imread(str(image_path), cv2.IMREAD_COLOR)
    if img is None:
        print(f"[推理] 读取图像失败: {image_path}")
        return
    h, w = img.shape[:2]

    if result.masks is None or result.masks.xy is None:
        print("[推理] 未检测到分割掩码")
        return

    count = 0
    for seg in result.masks.xy:  # 每个实例一个多边形
        poly = np.array(seg, dtype=np.int32)
        rectified = rectify_and_crop(img, poly)
        save_path = out_dir / f"crop_{count:02d}.png"
        cv2.imwrite(str(save_path), rectified)
        count += 1

    print(f"[推理] 已保存矫正裁剪 {count} 张到: {out_dir}")


def evaluate_and_dump_results(val_dir: Path, weights: Path, out_root: Optional[Path] = None, conf: float = 0.25, sample_k: Optional[int] = None) -> None:
    from ultralytics import YOLO
    import numpy as np
    import cv2
    import random
    val_dir = Path(val_dir)
    out_root = out_root or (val_dir.parent.parent / "eval_results")
    overlay_dir = out_root / "overlays"
    compare_dir = out_root / "comparisons"
    crops_root = out_root / "crops"
    overlay_dir.mkdir(parents=True, exist_ok=True)
    compare_dir.mkdir(parents=True, exist_ok=True)
    crops_root.mkdir(parents=True, exist_ok=True)

    model = YOLO(str(weights))
    images = [p for p in val_dir.rglob("*") if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".bmp"}]
    if sample_k is not None and sample_k > 0 and len(images) > sample_k:
        images = random.sample(images, sample_k)
        print(f"[评估] 随机抽样 {len(images)} 张，保存到: {out_root}")
    else:
        print(f"[评估] 共 {len(images)} 张，保存到: {out_root}")
    for idx, img_path in enumerate(sorted(images)):
        img = cv2.imread(str(img_path), cv2.IMREAD_COLOR)
        if img is None:
            continue
        results = model.predict(source=str(img_path), conf=conf, verbose=False)
        if not results:
            continue
        res = results[0]
        h, w = img.shape[:2]
        # 生成叠加图
        overlay = img.copy()
        if res.masks is not None and res.masks.xy is not None:
            for seg in res.masks.xy:
                poly = np.array(seg, dtype=np.int32)
                overlay = cv2.polylines(overlay, [poly], isClosed=True, color=(0, 255, 0), thickness=2)
                fill = np.zeros((h, w, 3), dtype=np.uint8)
                cv2.fillPoly(fill, [poly], (0, 255, 0))
                overlay = cv2.addWeighted(overlay, 1.0, fill, 0.2, 0)
                # 矫正裁剪
                crop = rectify_and_crop(img, poly)
                dst_dir = crops_root / img_path.stem
                dst_dir.mkdir(parents=True, exist_ok=True)
                cv2.imwrite(str(dst_dir / f"crop_{len(list(dst_dir.iterdir())):02d}.png"), crop)
        cv2.imwrite(str(overlay_dir / f"{img_path.stem}.jpg"), overlay)
        # 原图 vs 叠加对比
        side = np.concatenate([img, overlay], axis=1)
        cv2.imwrite(str(compare_dir / f"{img_path.stem}.jpg"), side)
        if (idx + 1) % 5 == 0 or (idx + 1) == len(images):
            print(f"  已处理 {idx+1}/{len(images)}")


def infer_compare_folder(original_dir: Path, weights: Path, out_dir: Path, conf: float = 0.15) -> None:
    """
    对 original_dir 下的图片做推理，将 原图|叠加 对比图保存到 out_dir。
    仅保存对比图（不保存裁剪）。
    """
    from ultralytics import YOLO
    import cv2
    import numpy as np

    original_dir = Path(original_dir)
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    model = YOLO(str(weights))
    images = [p for p in original_dir.rglob("*") if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".bmp"}]
    print(f"[测试集] 从 {original_dir} 读取 {len(images)} 张，结果输出到 {out_dir}")
    for idx, img_path in enumerate(sorted(images)):
        img = cv2.imread(str(img_path), cv2.IMREAD_COLOR)
        if img is None:
            continue
        h, w = img.shape[:2]
        results = model.predict(source=str(img_path), conf=conf, verbose=False)
        overlay = img.copy()
        if results and results[0].masks is not None and results[0].masks.xy is not None:
            for seg in results[0].masks.xy:
                poly = np.array(seg, dtype=np.int32)
                overlay = cv2.polylines(overlay, [poly], True, (0, 255, 0), 2)
                mask_fill = np.zeros((h, w, 3), dtype=np.uint8)
                cv2.fillPoly(mask_fill, [poly], (0, 255, 0))
                overlay = cv2.addWeighted(overlay, 1.0, mask_fill, 0.2, 0)
        else:
            print(f"  [提示] 未检测到掩码: {img_path.name}")

        side = np.concatenate([img, overlay], axis=1)
        cv2.imwrite(str(out_dir / f"{img_path.stem}.jpg"), side)
        if (idx + 1) % 10 == 0 or (idx + 1) == len(images):
            print(f"  已处理 {idx+1}/{len(images)}")


def main():
    """
    使用说明：
    1) 先准备数据集（单类：label），结构如下（YOLO 分割）：
       <DATASET_ROOT>/
         data.yaml               # 本脚本可自动生成模板
         images/train/*.jpg|png
         images/val/*.jpg|png
         labels/train/*.txt      # 与图像同名，YOLOv8-seg 标注格式
         labels/val/*.txt

    2) 首次运行会在 DATASET_ROOT 写入 data.yaml，并创建空目录；
       请把标注好的数据放入对应目录后再次运行，开始训练。
    """

    _check_deps()

    # 数据集根路径：项目内 ./Datasets/label_seg
    DATASET_ROOT = (Path(__file__).resolve().parent / "Datasets" / "label_seg").resolve()
    CLASS_NAMES = ["label"]  # 单类：体检标签

    ensure_dataset_dirs(DATASET_ROOT)

    # 可选：是否执行 Labelme→YOLOv8 分割转换（函数在 Labelme.py）
    RUN_LABELME_CONVERT = False  # 需要时改为 True
    LABELME_DIR = Path(r"D:\Datasets\labelme_raw")  # 你的 Labelme JSON+图片目录
    if RUN_LABELME_CONVERT:
        from Labelme import convert_labelme_to_yolov8_seg
        print("[Labelme 转换] 开始...")
        convert_labelme_to_yolov8_seg(LABELME_DIR, DATASET_ROOT, class_name="label", val_ratio=0.1)
        print("[Labelme 转换] 结束。")
    data_yaml = DATASET_ROOT / "data.yaml"
    if not data_yaml.exists():
        write_data_yaml(DATASET_ROOT, CLASS_NAMES, data_yaml)
        print(f"[初始化] 已生成数据配置: {data_yaml}")
        quick_dataset_report(DATASET_ROOT)
        print("[提示] 请将图像与标注放入 images/ 与 labels/ 目录后，重新运行本脚本开始训练。")
        return
    else:
        # 若 YAML 内 path 与当前 DATASET_ROOT 不一致，自动修正
        try:
            with open(data_yaml, "r", encoding="utf-8") as f:
                content = f.read()
            expected_path_line = f"path: {DATASET_ROOT.resolve()}"
            if "path:" in content and expected_path_line not in content.splitlines()[0]:
                write_data_yaml(DATASET_ROOT, CLASS_NAMES, data_yaml)
                print(f"[修正] 已更新 data.yaml 的 path 为: {DATASET_ROOT}")
        except Exception:
            # 读失败则重写，保证一致
            write_data_yaml(DATASET_ROOT, CLASS_NAMES, data_yaml)
            print(f"[修正] 已重写 data.yaml: {data_yaml}")

    quick_dataset_report(DATASET_ROOT)

    # 训练
    best = train_segmentation(
        data_yaml=data_yaml,
        pretrained="yolov8n-seg.pt",  # 轻量级，适合移动端部署
        imgsz=640,
        epochs=100,
        batch=8,
        device=None,
        project="runs/segment",
        name="label-seg",
    )

    # 训练脚本职责到此结束（评估/测试请使用 test.py）

    # 推理 + 裁剪示例（从验证集挑一张）
    val_imgs = sorted((DATASET_ROOT / "images/val").glob("**/*"))
    if val_imgs:
        demo_predict_and_crop(val_imgs[0], best)
    else:
        print("[推理] 未找到验证集图像，跳过示例推理。")


if __name__ == "__main__":
    main()



