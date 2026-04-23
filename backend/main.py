import sys
import os
import torch
import cv2
import numpy as np
import io
import warnings
warnings.filterwarnings('ignore') # Suppress pytorch/ultralytics console noise

from fastapi import FastAPI, UploadFile, File
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from collections import OrderedDict
from ultralytics import YOLO
from ensemble_boxes import weighted_boxes_fusion

# Add RetinaFace repo to path so its modules can be loaded
script_dir = os.path.dirname(os.path.abspath(__file__))
retina_repo = os.path.join(script_dir, 'Pytorch_Retinaface')
if retina_repo not in sys.path:
    sys.path.insert(0, retina_repo)

try:
    from models.retinaface import RetinaFace
    from data import cfg_mnet
    from layers.functions.prior_box import PriorBox
    from utils.box_utils import decode
except ImportError as e:
    print(f"Failed to load RetinaFace dependencies: {e}")
    print("Please ensure Pytorch_Retinaface is identically cloned into the backend/.")

from constants import EMOTION_DICT, COLOR_DICT, get_zeroed_out
from model_defs import CNN_LSTM

app = FastAPI()

# Allow CORS for the frontend on port 3000
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
print(f"Using device: {device}")

# --- INITIALIZE ALL MODELS --- #
try:
    print("Loading YOLO model...")
    yolo_model = YOLO(os.path.join(script_dir, 'weights', 'best.pt'))
    
    print("Loading RetinaFace model...")
    cfg_mnet['pretrain'] = False
    retina_net = RetinaFace(cfg=cfg_mnet, phase='test')
    retina_state = torch.load(os.path.join(script_dir, 'weights', 'retina_detector.pth'), map_location=device, weights_only=False)
    parsed_retina = OrderedDict([(k[7:] if k.startswith('module.') else k, v) for k, v in retina_state.items()])
    retina_net.load_state_dict(parsed_retina, strict=False)
    retina_net.eval().to(device)
    
    print("Loading Emotion Recognition model...")
    emotion_model = CNN_LSTM().to(device)
    emotion_model.load_state_dict(torch.load(os.path.join(script_dir, 'weights', 'emotion_model.pth'), map_location=device, weights_only=False))
    emotion_model.eval()
    print("All models loaded successfully.")
except Exception as e:
    print(f"CRITICAL ERROR: Failed to load models: {e}")
    sys.exit(1)

import shutil
import tempfile

def extract_emotion_counts(img_arr: np.ndarray):
    """Internal helper to get raw emotion counts and face details from an image array."""
    h, w, _ = img_arr.shape
    gray = cv2.cvtColor(img_arr, cv2.COLOR_BGR2GRAY)
    
    # 1. Ensemble Detection
    y_res = yolo_model(img_arr, conf=0.4, verbose=False)[0]
    y_boxes = [b.xyxyn[0].tolist() for b in y_res.boxes]
    y_scores = [b.conf.item() for b in y_res.boxes]

    img_p = np.float32(img_arr) - (104, 117, 123)
    img_p = torch.from_numpy(img_p.transpose(2, 0, 1)).unsqueeze(0).to(device).float()
    loc, conf, _ = retina_net(img_p)
    priors = PriorBox(cfg_mnet, image_size=(h, w)).forward().to(device)
    boxes = decode(loc.data.squeeze(0), priors.data, cfg_mnet['variance'])
    
    r_scores = conf.squeeze(0).data.cpu().numpy()[:, 1]
    rb, rs = [], []
    for i, s in enumerate(r_scores):
        if s > 0.5:
            box = boxes[i].cpu().numpy()
            rb.append([box[0]/w, box[1]/h, box[2]/w, box[3]/h])
            rs.append(float(s))

    if not y_boxes and not rb:
        return {}, []
    
    f_boxes, _, _ = weighted_boxes_fusion(
        [y_boxes, rb], [y_scores, rs], [[0]*len(y_boxes), [0]*len(rb)], weights=[2,1], iou_thr=0.45, skip_box_thr=0.1
    )

    emotions_counts = {k: 0 for k in EMOTION_DICT.values()}
    face_details = []
    
    for i, box in enumerate(f_boxes):
        x1, y1, x2, y2 = int(box[0]*w), int(box[1]*h), int(box[2]*w), int(box[3]*h)
        face_roi = gray[max(0,y1):min(h,y2), max(0,x1):min(w,x2)]
        if face_roi.size == 0: continue
            
        face_roi = cv2.resize(face_roi, (48, 48)) / 255.0
        face_tensor = torch.from_numpy(face_roi).float().unsqueeze(0).to(device)
        seq = torch.stack([face_tensor] * 5).unsqueeze(0).to(device)
        
        with torch.no_grad():
            output = emotion_model(seq)
            probs = torch.softmax(output, dim=1)
            max_prob = torch.max(probs).item()
            label = EMOTION_DICT[torch.argmax(output).item()]
            emotions_counts[label] += 1
            face_details.append({
                "box": [float(box[0]), float(box[1]), float(box[2]), float(box[3])],
                "emotion": label,
                "confidence": int(max_prob * 100),
                "color": COLOR_DICT.get(label, "#94a3b8")
            })
            
    return emotions_counts, face_details

def infer_image(img_arr: np.ndarray):
    counts, faces = extract_emotion_counts(img_arr)
    total = sum(counts.values())
    if total == 0: return {"summary": [], "faces": []}
    
    summary = []
    for emotion, count in counts.items():
        summary.append({
            "emotion": emotion,
            "value": int((count / total) * 100),
            "color": COLOR_DICT.get(emotion, "#94a3b8")
        })
    return {"summary": summary, "faces": faces}

def process_video(video_path: str):
    cap = cv2.VideoCapture(video_path)
    fps = cap.get(cv2.CAP_PROP_FPS)
    if not fps or fps <= 0: fps = 30
    
    # Sample 1 frame per second to keep it responsive
    skip_frames = int(fps)
    aggregated_counts = {k: 0 for k in EMOTION_DICT.values()}
    representative_faces = [] # We'll show faces from the first successful detection
    
    frame_idx = 0
    while cap.isOpened():
        ret, frame = cap.read()
        if not ret: break
        
        if frame_idx % skip_frames == 0:
            counts, faces = extract_emotion_counts(frame)
            for k, v in counts.items():
                aggregated_counts[k] += v
            if not representative_faces and faces:
                representative_faces = faces
        
        frame_idx += 1
    
    cap.release()
    total = sum(aggregated_counts.values())
    if total == 0: return {"summary": [], "faces": []}
    
    summary = []
    for emotion, count in aggregated_counts.items():
        summary.append({
            "emotion": emotion,
            "value": int((count / total) * 100),
            "color": COLOR_DICT.get(emotion, "#94a3b8")
        })
    return {"summary": summary, "faces": representative_faces}

@app.post("/analyze")
async def analyze_media(file: UploadFile = File(...)):
    if file.content_type.startswith("video/"):
        # Video still needs temp file for cv2.VideoCapture
        temp_dir = os.path.join(script_dir, "temp_uploads")
        os.makedirs(temp_dir, exist_ok=True)
        extension = os.path.splitext(file.filename)[1]
        temp_path = os.path.join(temp_dir, f"{tempfile.mktemp()}{extension}")
        
        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        try:
            analysis = process_video(temp_path)
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)
    else:
        # Images (including live frames) processed in memory for speed
        content = await file.read()
        nparr = np.frombuffer(content, np.uint8)
        img_arr = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img_arr is None:
            return JSONResponse(content={"error": "Failed to decode image."}, status_code=400)
        analysis = infer_image(img_arr)

    if not analysis["summary"]:
        zeroed_out = get_zeroed_out()
        return JSONResponse(content={"summary": zeroed_out, "faces": []})
        
    # Re-normalize and ensure consistency with frontend
    zeroed_out = get_zeroed_out()
    final_summary = []
    for default in zeroed_out:
        found = next((x for x in analysis["summary"] if x['emotion'] == default['emotion']), None)
        final_summary.append(found if found else default)
        
    total_val = sum(r["value"] for r in final_summary)
    if total_val > 0 and total_val != 100:
        max_emotion = max(final_summary, key=lambda x: x["value"])
        max_emotion["value"] += (100 - total_val)
        
    return JSONResponse(content={"summary": final_summary, "faces": analysis["faces"]})
