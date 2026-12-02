from platform import processor
from transformers import CLIPProcessor, CLIPModel
from PIL import Image

MODEL_NAME = "openai/clip-vit-base-patch32"

print("Loading CLIP model....")

model = CLIPModel.from_pretrained(MODEL_NAME)
processor = CLIPProcessor.from_pretrained(MODEL_NAME)

image_path = input("Enter image path: ")

image = Image.open(image_path).convert("RGB")

texts = [
    "a photo showing water leakage",
    "a photo showing a pothole or "
]