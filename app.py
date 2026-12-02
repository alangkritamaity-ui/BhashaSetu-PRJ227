
from flask import Flask, render_template, request, jsonify
from deep_translator import GoogleTranslator
from PIL import Image
from transformers import pipeline
from pypdf import PdfReader
from docx import Document
from werkzeug.utils import secure_filename
import requests
import io
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 12 * 1024 * 1024

classifier = None

LANGUAGES = {
    "auto": "Auto Detect",
    "en": "English",
    "kn": "Kannada",
    "ta": "Tamil",
    "te": "Telugu",
    "hi": "Hindi",
    "ml": "Malayalam",
    "bn": "Bengali",
    "gu": "Gujarati",
    "mr": "Marathi",
    "pa": "Punjabi",
    "ur": "Urdu",
    "es": "Spanish",
    "fr": "French",
    "de": "German",
    "ja": "Japanese",
    "ko": "Korean",
    "zh-CN": "Chinese",
    "ar": "Arabic",
    "ru": "Russian"
}

def translate_text(text, source, target):
    if not text.strip():
        raise ValueError("Please enter some text.")

    if target == "auto":
        raise ValueError("Please choose a target language.")

    language_codes = {
        "auto": "autodetect",
        "en": "en",
        "kn": "kn",
        "ta": "ta",
        "te": "te",
        "hi": "hi",
        "ml": "ml"
    }

    source_code = language_codes.get(source, source)
    target_code = language_codes.get(target, target)

    response = requests.get(
        "https://api.mymemory.translated.net/get",
        params={
            "q": text[:4500],
            "langpair": f"{source_code}|{target_code}"
        },
        timeout=20
    )

    response.raise_for_status()
    data = response.json()

    if data.get("responseStatus") != 200:
        raise ValueError(
            data.get("responseDetails", "Translation failed.")
        )

    return data["responseData"]["translatedText"]

@app.route("/")
def home():
    return render_template(
        "index.html",
        languages=LANGUAGES
    )

@app.route("/api/translate", methods=["POST"])
def translate():
    try:
        data = request.get_json()

        result = translate_text(
            data.get("text", ""),
            data.get("source", "auto"),
            data.get("target", "kn")
        )

        return jsonify({"translated": result})

    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/translate-file", methods=["POST"])
def translate_file():
    try:
        file = request.files.get("file")

        if not file or not file.filename:
            raise ValueError("Please select a file.")

        filename = secure_filename(file.filename)
        extension = filename.rsplit(".", 1)[-1].lower()
        data = file.read()

        if extension == "txt":
            text = data.decode("utf-8", errors="replace")

        elif extension == "pdf":
            pdf = PdfReader(io.BytesIO(data))
            text = "\n".join(
                page.extract_text() or ""
                for page in pdf.pages
            )

        elif extension == "docx":
            doc = Document(io.BytesIO(data))
            text = "\n".join(
                paragraph.text
                for paragraph in doc.paragraphs
            )

        else:
            raise ValueError(
                "Upload TXT, PDF or DOCX files only."
            )

        source = request.form.get("source", "auto")
        target = request.form.get("target", "kn")

        result = translate_text(text, source, target)

        return jsonify({
            "original": text,
            "translated": result
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/classify-image", methods=["POST"])
def classify_image():
    global classifier

    try:
        file = request.files.get("image")

        if not file:
            raise ValueError("Please select an image.")

        image = Image.open(
            io.BytesIO(file.read())
        ).convert("RGB")

        if classifier is None:
            classifier = pipeline(
                "image-classification",
                model="google/vit-base-patch16-224"
            )

        predictions = classifier(image, top_k=5)

        return jsonify({
            "label": predictions[0]["label"],
            "score": round(
                predictions[0]["score"] * 100, 2
            ),
            "predictions": predictions,
            "note": (
                "This is a general image classifier. "
                "A close-up of cat eyes may be difficult "
                "to identify accurately."
            )
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.errorhandler(413)
def file_too_large(error):
    return jsonify({
        "error": "Maximum upload size is 12 MB."
    }), 413

if __name__ == "__main__":
    app.run(debug=True)
