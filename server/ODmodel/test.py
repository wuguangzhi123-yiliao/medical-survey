# -*- coding: utf-8 -*-
from pathlib import Path
from typing import Optional

import cv2
import numpy as np

def _latest_best_pt(project_root: Path) -> Optional[Path]:
    """
    Prefer an explicit weights/best.pt in the project root; otherwise fall back
    to the newest runs/segment/**/weights/best.pt file.
    """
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


def rectify_and_crop(bgr, polygon):
    import numpy as np
    import cv2
    import numpy as np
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


def crop_with_padding(bgr, polygon, pad: int = 20):
    poly = np.array(polygon, dtype=np.int32)
    h, w = bgr.shape[:2]
    x, y, ww, hh = cv2.boundingRect(poly)
    x1 = max(0, x - pad)
    y1 = max(0, y - pad)
    x2 = min(w, x + ww + pad)
    y2 = min(h, y + hh + pad)
    return bgr[y1:y2, x1:x2].copy()


def evaluate_and_dump_results(src_dir: Path, weights: Path, out_root: Path, conf: float = 0.15) -> None:
    from ultralytics import YOLO
    import numpy as np
    import cv2

    src_dir = Path(src_dir)
    out_root = Path(out_root)
    overlay_dir = out_root / "overlays"
    compare_dir = out_root / "comparisons"
    crops_root = out_root / "crops"
    overlay_dir.mkdir(parents=True, exist_ok=True)
    compare_dir.mkdir(parents=True, exist_ok=True)
    crops_root.mkdir(parents=True, exist_ok=True)

    model = YOLO(str(weights))
    images = [p for p in src_dir.rglob("*") if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".bmp"}]
    print(f"[INFO] evaluating {len(images)} images from {src_dir} -> {out_root}")

    for idx, img_path in enumerate(sorted(images)):
        img = cv2.imread(str(img_path), cv2.IMREAD_COLOR)
        if img is None:
            continue
        h, w = img.shape[:2]
        res = model.predict(source=str(img_path), conf=conf, verbose=False)[0]
        overlay = img.copy()
        if res.masks is not None and res.masks.xy is not None:
            for seg in res.masks.xy:
                poly = np.array(seg, dtype=np.int32)
                overlay = cv2.polylines(overlay, [poly], True, (0, 255, 0), 2)
                mask_fill = np.zeros((h, w, 3), dtype=np.uint8)
                cv2.fillPoly(mask_fill, [poly], (0, 255, 0))
                overlay = cv2.addWeighted(overlay, 1.0, mask_fill, 0.2, 0)
                crop = rectify_and_crop(img, poly)
                d = crops_root / img_path.stem
                d.mkdir(parents=True, exist_ok=True)
                cv2.imwrite(str(d / f"crop_{len(list(d.iterdir())):02d}.png"), crop)
        side = np.concatenate([img, overlay], axis=1)
        cv2.imwrite(str(overlay_dir / f"{img_path.stem}.jpg"), overlay)
        cv2.imwrite(str(compare_dir / f"{img_path.stem}.jpg"), side)
        if (idx + 1) % 10 == 0 or (idx + 1) == len(images):
            print(f"  processed {idx+1}/{len(images)}")


def infer_compare_folder(original_dir: Path, weights: Path, out_dir: Path, conf: float = 0.15) -> None:
    from ultralytics import YOLO
    import cv2
    import numpy as np

    original_dir = Path(original_dir)
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    model = YOLO(str(weights))
    images = [p for p in original_dir.rglob("*") if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".bmp"}]
    print(f"[TEST] {original_dir} -> {out_dir} ({len(images)} images")
    for idx, img_path in enumerate(sorted(images)):
        img = cv2.imread(str(img_path), cv2.IMREAD_COLOR)
        if img is None:
            continue
        h, w = img.shape[:2]
        res = model.predict(source=str(img_path), conf=conf, verbose=False)[0]
        crops = []
        if res.masks is not None and res.masks.xy is not None:
            for seg in res.masks.xy:
                poly = np.array(seg, dtype=np.int32)
                crop = crop_with_padding(img, poly, pad=20)
                if crop.size > 0:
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
        else:
            concat_img = img
        cv2.imwrite(str(out_dir / f"{img_path.stem}.jpg"), concat_img)
        if (idx + 1) % 10 == 0 or (idx + 1) == len(images):
            print(f"  processed {idx+1}/{len(images)}")


def main():
    """
    Usage:
    1) Automatically picks the latest runs/segment/**/weights/best.pt (or edit manually).
    2) Generates overlays/comparisons/crops under runs/segment/<run>/train_eval.
    3) If ./test/original exists, saves comparison results into ./test/out.
    """
    root = Path(__file__).resolve().parent
    dataset_root = root / "Datasets" / "label_seg"
    weights = _latest_best_pt(root)
    if weights is None:
        raise FileNotFoundError("best.pt not found. Please train first via OCR.py.")
    print(f"[WEIGHTS] {weights}")

    # evaluate training data
    out_root = weights.parent.parent / "train_eval"
    evaluate_and_dump_results(dataset_root / "images" / "train", weights, out_root, conf=0.15)

    # evaluate optional test folder
    test_root = root / "test"
    orig = test_root / "original"
    alt_orig = root / "original"
    out_dir = test_root / "out"
    if orig.exists():
        infer_compare_folder(orig, weights, out_dir, conf=0.15)
    elif alt_orig.exists():
        infer_compare_folder(alt_orig, weights, out_dir, conf=0.15)
    else:
        print(f"[INFO] {orig} or {alt_orig} not found, skipping test comparisons.")


if __name__ == "__main__":
    main()


