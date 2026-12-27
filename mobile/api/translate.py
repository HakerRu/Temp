"""Private batch translator for short food labels. One JSON request per line."""
import json
import sys
import re
from pathlib import Path

import ctranslate2
import sentencepiece

models = {}


def translate(direction, texts):
    if direction not in models:
        base = Path(".data/translate-models") / f"translate-{direction}-1_9"
        tokenizer = sentencepiece.SentencePieceProcessor(model_file=str(base / "sentencepiece.model"))
        model = ctranslate2.Translator(str(base / "model"), device="cpu", intra_threads=3, compute_type="int8")
        models[direction] = tokenizer, model
    tokenizer, model = models[direction]
    # A food context disambiguates words such as "гранат" in short queries.
    prefix = "Еда: " if direction == "ru_en" else "Product: "
    phrases = [prefix + text.strip().lower().rstrip(".") + "." for text in texts]
    encoded = tokenizer.encode(phrases, out_type=str)
    result = model.translate_batch(
        encoded, beam_size=2, max_batch_size=32, max_decoding_length=96,
        no_repeat_ngram_size=4, disable_unk=True,
    )
    labels = [tokenizer.decode(r.hypotheses[0]).strip() for r in result]
    return [re.sub(r"^[^:]{1,28}:\s*", "", text).rstrip(".") for text in labels]


for line in sys.stdin:
    job = json.loads(line)
    try:
        labels = translate(job["direction"], job["texts"])
    except Exception as error:
        print("Translation failed:", type(error).__name__, file=sys.stderr)
        labels = None
    print(json.dumps({"id": job["id"], "labels": labels}), flush=True)
