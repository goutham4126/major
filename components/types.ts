export type EmotionResult = { 
    emotion: string; 
    value: number; 
    color: string 
};

export type FaceDetection = {
    box: [number, number, number, number]; // [x1, y1, x2, y2] normalized
    emotion: string;
    confidence: number;
    color: string;
};

export type AnalysisResponse = {
    summary: EmotionResult[];
    faces: FaceDetection[];
};

export type HistoryRecord = {
    id: string;
    date: string;
    timestamp: number;
    results: EmotionResult[];
    faces?: FaceDetection[]; // Optional for backward compatibility
};
