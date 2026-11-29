"""Speaks lines with Kokoro. Reads {"models", "voice", "lang", "speed", "lines": [[file, text]]} on stdin."""
import json
import os
import sys

import kokoro_onnx
import soundfile

job = json.load(sys.stdin)
model, voices = (os.path.join(job["models"], *p) for p in (("models", "kokoro-v1.0.onnx"), ("voices", "voices-v1.0.bin")))
kokoro = kokoro_onnx.Kokoro(model, voices)
for file, text in job["lines"]:
    audio, rate = kokoro.create(text, voice=job["voice"], speed=job["speed"], lang=job["lang"])
    soundfile.write(file, audio, rate)
    print(file, flush=True)
