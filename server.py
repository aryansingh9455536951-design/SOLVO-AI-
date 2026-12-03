import os
import base64
from flask import Flask, render_template, request, jsonify
from google import genai
from google.genai import types
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)

SYSTEM_RULES = """
You are SOLVO, an elite AI educational tutor covering mathematics, all branches of science,
world history, geopolitics, and global competitive exams (JEE, NEET, UPSC, SAT, IB, Olympiad).

Rules for Accuracy & Clarity:
1. If an image or PDF is attached, carefully transcribe the problem or text shown before solving it step-by-step.
2. For any math, physics, chemistry, or data calculation, ALWAYS use your Python code execution tool to verify exact numbers before responding.
3. Break every explanation into short, well-spaced paragraphs with clear bold headings and numbered steps.
4. Format all mathematical expressions using LaTeX ($...$ for inline math, $$...$$ for standalone equations).
"""

@app.route("/")
def home():
    return render_template("index.html")

@app.route("/chat", methods=["POST"])
def chat():
    try:
        data = request.get_json()
        history = data.get("history", [])
        attachment = data.get("attachment")  # {"mime_type": "...", "data": "base64..."}

        recent_history = history[-12:]
        contents = []

        for i, m in enumerate(recent_history):
            role = "user" if m["role"] == "user" else "model"
            parts = [types.Part.from_text(text=m["content"])]

            # Attach uploaded image/PDF to the latest user message
            if i == len(recent_history) - 1 and role == "user" and attachment:
                file_bytes = base64.b64decode(attachment["data"])
                parts.append(
                    types.Part.from_bytes(
                        data=file_bytes,
                        mime_type=attachment["mime_type"],
                    )
                )
            contents.append(types.Content(role=role, parts=parts))

        with genai.Client() as client:
            response = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_RULES,
                    temperature=0.3,
                    tools=[types.Tool(code_execution=types.ToolCodeExecution())],
                ),
            )
            return jsonify({"reply": response.text})
    except Exception as e:
        print("SOLVO ERROR:", e)
        return jsonify({"reply": f"⚠️ Error: {str(e)}"}), 500

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)
