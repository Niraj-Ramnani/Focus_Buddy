from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import joblib
import os
import uvicorn
import numpy as np
from contextlib import asynccontextmanager

# Global variable for the model
model = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load model on startup
    global model
    model_path = os.path.join(os.path.dirname(__file__), 'focus_classifier.pkl')
    try:
        if os.path.exists(model_path):
            model = joblib.load(model_path)
            print("Model loaded successfully.")
        else:
            print(f"Warning: Model not found at {model_path}")
    except Exception as e:
        print(f"Error loading model: {e}")
    yield
    # Cleanup on shutdown (optional)
    model = None

app = FastAPI(title="FocusBuddy ML API", lifespan=lifespan)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request Data Model
class PredictRequest(BaseModel):
    title: str
    url: Optional[str] = None
    platform: Optional[str] = None
    videoTitle: Optional[str] = None
    channelName: Optional[str] = None

# Health Check
@app.get("/health")
async def health():
    try:
        return {
            "status": "ok",
            "model_loaded": model is not None
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Prediction Logic
def perform_prediction(item: PredictRequest):
    if model is None:
        raise Exception("Model not loaded")
    
    # Logic: if platform is "youtube" and videoTitle exists, use videoTitle
    input_text = item.title
    if item.platform == "youtube" and item.videoTitle:
        input_text = item.videoTitle
    
    # Run prediction
    prediction = model.predict([input_text])[0]
    
    # Get confidence (if model supports predict_proba)
    try:
        probs = model.predict_proba([input_text])[0]
        # MultinomialNB classes are usually ordered alphabetically: distracted, focused, neutral
        # We need the prob for the predicted class
        class_idx = list(model.classes_).index(prediction)
        confidence = float(probs[class_idx])
    except:
        confidence = 1.0 # Fallback

    return {
        "label": prediction,
        "confidence": round(confidence, 4),
        "source": "ml_model"
    }

# Single Prediction Endpoint
@app.post("/predict")
async def predict(item: PredictRequest):
    if model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")
    
    try:
        return perform_prediction(item)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Batch Prediction Endpoint
@app.post("/predict/batch")
async def predict_batch(items: List[PredictRequest]):
    if model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")
    
    try:
        results = [perform_prediction(item) for item in items]
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
