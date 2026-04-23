EMOTION_DICT = {
    0: "Angry",
    1: "Disgust",
    2: "Fear",
    3: "Happy",
    4: "Sad",
    5: "Surprise",
    6: "Neutral"
}

COLOR_DICT = {
    "Angry": "#ef4444",
    "Disgust": "#d946ef",
    "Fear": "#8b5cf6",
    "Happy": "#10b981",
    "Sad": "#3b82f6",
    "Surprise": "#f59e0b",
    "Neutral": "#94a3b8"
}

def get_zeroed_out():
    return [
        {"emotion": "Happy", "value": 0, "color": COLOR_DICT["Happy"]},
        {"emotion": "Neutral", "value": 0, "color": COLOR_DICT["Neutral"]},
        {"emotion": "Surprise", "value": 0, "color": COLOR_DICT["Surprise"]},
        {"emotion": "Sad", "value": 0, "color": COLOR_DICT["Sad"]},
        {"emotion": "Angry", "value": 0, "color": COLOR_DICT["Angry"]},
        {"emotion": "Disgust", "value": 0, "color": COLOR_DICT["Disgust"]},
        {"emotion": "Fear", "value": 0, "color": COLOR_DICT["Fear"]},
    ]
