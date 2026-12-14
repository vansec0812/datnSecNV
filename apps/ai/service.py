"""CPU inference. Only Spring can submit stripped text or an explicitly selected image."""
import base64
import os
import secrets
import threading
from functools import lru_cache
from io import BytesIO

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(docs_url=None, redoc_url=None)
inference_lock = threading.Lock()


def authenticate(x_service_token: str = Header(default="")):
    if not secrets.compare_digest(x_service_token, os.environ["AI_SERVICE_TOKEN"]):
        raise HTTPException(403)


class Document(BaseModel):
    id: str
    text: str = Field(max_length=6000)


class Search(BaseModel):
    text: str = Field(min_length=1, max_length=6000)
    candidates: list[Document] = Field(max_length=100)


class Scan(BaseModel):
    image: str = Field(max_length=14_000_000)


@lru_cache(maxsize=1)
def encoder():
    from sentence_transformers import SentenceTransformer
    return SentenceTransformer("intfloat/multilingual-e5-small", device="cpu")


@lru_cache(maxsize=1)
def reader():
    from paddleocr import PaddleOCR
    return PaddleOCR(text_detection_model_name="PP-OCRv5_mobile_det",
                     text_recognition_model_name="latin_PP-OCRv5_mobile_rec",
                     use_doc_orientation_classify=False, use_doc_unwarping=False,
                     use_textline_orientation=False, device="cpu", enable_mkldnn=False)


@app.post("/rank", dependencies=[Depends(authenticate)])
def rank(data: Search):
    if not data.candidates:
        return {"model": "intfloat/multilingual-e5-small", "items": []}
    with inference_lock:
        vectors = encoder().encode(["query: " + data.text] + ["passage: " + row.text for row in data.candidates],
                                   normalize_embeddings=True, show_progress_bar=False)
    scores = vectors[1:] @ vectors[0]
    indexes = scores.argsort()[::-1][:5]
    return {"model": "intfloat/multilingual-e5-small",
            "items": [{"id": data.candidates[i].id, "score": float(scores[i])} for i in indexes]}


@app.post("/ocr", dependencies=[Depends(authenticate)])
def scan(data: Scan):
    import numpy as np
    from PIL import Image
    try:
        with Image.open(BytesIO(base64.b64decode(data.image, validate=True))) as image:
            if image.width * image.height > 18_000_000:
                raise ValueError()
            rgb = np.array(image.convert("RGB"))
    except (OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(422, "Ảnh không hợp lệ hoặc quá lớn.")
    with inference_lock:
        result = next(iter(reader().predict(rgb[:, :, ::-1].copy())))
    return {"model": "PP-OCRv5 mobile · Latin", "text": "\n".join(result["rec_texts"])}
