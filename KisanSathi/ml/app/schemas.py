"""Pydantic request/response models shared by the routers."""
from typing import List, Optional
from pydantic import BaseModel, Field


class YieldPredictRequest(BaseModel):
    cropCategory: str = Field(..., description="cereal | pulse | oilseed | cash | vegetable | fruit")
    soilType: str = Field(..., description="loamy | sandy | clay | silty | peaty | chalky | unknown")
    season: str = Field(..., description="kharif | rabi | zaid")
    temperatureC: float
    rainfallMm: float
    humidity: float = 60
    waterAvailability: str = Field("medium", description="low | medium | high")
    areaHectares: float = 1.0
    baseYieldTonsPerHa: Optional[float] = Field(
        None, description="Optional catalog baseline (from the crop's expectedYieldTonsPerHa) to anchor the estimate."
    )


class YieldPredictResponse(BaseModel):
    tonsPerHa: float
    totalTons: float
    confidence: float
    modelVersion: str


class DiseaseDiagnoseResponse(BaseModel):
    disease: str
    confidence: float
    signals: List[str] = []
    chemical: List[str] = []
    organic: List[str] = []
    prevention: List[str] = []
    modelVersion: str = "v1"
    
    # Gen-AI Detailed Advisory and Audio Link Integration
    advisory: Optional[str] = None
    audio_url: Optional[str] = None


class DetectionInfo(BaseModel):
    label: str
    confidence: float
    frameIndex: int = Field(0, description="Which extracted frame the detection came from (0 for images)")


class ClassificationInfo(BaseModel):
    disease: str
    confidence: float
    topK: List[dict]
    modelReady: bool = Field(
        ..., description="False if no fine-tuned classifier checkpoint is loaded yet (untrained head)."
    )


class AnalyzeResponse(BaseModel):
    """Full pipeline response: detection -> crop -> classification -> Gemini advisory -> audio."""
    detection: DetectionInfo
    classification: ClassificationInfo
    cropName: str
    languageCode: str
    advisoryText: Optional[str] = None
    audioUrl: Optional[str] = None
    audioPath: Optional[str] = None