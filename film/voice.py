"""Synthesize whole scenes and retain the voice model's phoneme boundaries."""
import hashlib
import json
import sys
from pathlib import Path

from offline import disable_network
disable_network()

import numpy as np
import onnx
import onnxruntime as rt
rt.disable_telemetry_events()
from kokoro_onnx import Kokoro

BUILD = Path("build/voice")
STYLE = "af_heart"
SPEED = .96
SPOKEN = {
    "13.722": "thirteen point seven two two",
    "242.47": "two hundred and forty two point four seven",
    "Kepler-69": "Kepler sixty nine",
    "133": "a hundred and thirty three",
    "Astropy": "Astro Pie",
    "43%": "forty three percent",
    "WebAssembly": "Web Assembly",
    "29,000": "twenty nine thousand",
}


def load_voice(model_path, voices):
    # Expose the existing lengths from the encoder, leaving synthesis unchanged.
    # The pinned v1.0 network already uses these to expand its phonemes.
    model = onnx.load(model_path)
    durations = next(n.input[0] for n in model.graph.node if n.name == "/encoder/CumSum")
    model.graph.node.append(onnx.helper.make_node("Identity", [durations], ["duration"]))
    model.graph.output.append(
        onnx.helper.make_tensor_value_info("duration", onnx.TensorProto.INT64, [None])
    )
    graph = BUILD / "timed.onnx"
    onnx.save(model, graph)
    del model
    opts = rt.SessionOptions()
    opts.intra_op_num_threads = 4
    opts.inter_op_num_threads = 1
    session = rt.InferenceSession(str(graph), sess_options=opts, providers=["CPUExecutionProvider"])
    return Kokoro.from_session(session, voices)


def say(scene, voice):
    cues = scene["cues"]
    phrases = []
    for caption in cues:
        words = caption.replace("\n", " ")
        for short, pronunciation in SPOKEN.items():
            words = words.replace(short, pronunciation)
        phrases.append(voice.tokenizer.phonemize(words, "en-us"))
    phonemes = " ".join(phrases)
    speed = scene.get("speed", SPEED)
    key = hashlib.sha256(f"{STYLE}/{speed}/{phonemes}".encode()).hexdigest()
    take = BUILD / (scene["id"] + ".npz")
    if take.exists() and str(np.load(take)["key"]) == key:
        return
    audio, sr, times = voice.create_timed(
        phonemes, STYLE, speed=speed, is_phonemes=True, sentence_pause=.36, clause_pause=.12
    )
    assert sr == 24000 and "".join(t.phoneme for t in times) == phonemes
    boundaries = []
    index = 0
    for phrase in phrases:
        boundaries.append(times[index].start)
        index += len(phrase) + 1
    np.savez(take, audio=audio, sr=sr, starts=boundaries, key=key)
    print(scene["id"], round(len(audio)/sr, 2), np.round(boundaries, 2), flush=True)


if __name__ == "__main__":
    BUILD.mkdir(exist_ok=True, parents=True)
    engine = load_voice(*sys.argv[1:])
    for item in json.loads(Path("film/script.json").read_text()):
        say(item, engine)
