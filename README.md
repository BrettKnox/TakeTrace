# TakeTrace

Find where a short clip came from in a longer take. I built this for the moment when I have an edit and need the timestamp in the original recording.

**[Download the offline app](https://github.com/BrettKnox/TakeTrace/releases/latest/download/TakeTrace.zip)** · Extract the ZIP and open `index.html` in Chrome or Edge. No installation or server. Audio stays in the browser.

![TakeTrace showing the strongest match from 5 to 15 seconds, the other suggested cuts and a pair of frequency strips](preview.png)

## Try the timing test

Start at low volume. The demo uses pulses of filtered noise. Play **Clip**, then **Passage** at 00:05.0. The passage is quieter and has added noise. Move **Inspect start** to 00:30.0. This copy is clean, but the two halves have traded places. Watch where the bright patterns in the strips stop lining up.

For your own material, choose a 1 to 15 second excerpt and the longer recording. Listen to a candidate and copy its time range into your edit notes. Scores are averages of cosine similarities. Even unrelated files have a best candidate.

## Why timing matters

In my [ARTIST-20 experiment](https://wukoric.com/projects/artist20#comparison), I turned three seconds of music into an image to classify the artist. An editor needs a different answer. Two cuts can have the same sounds in a different order, and only one matches the edit.

TakeTrace decodes the first channel at 24 kHz. Every 100 ms it measures eight scales of Haar detail energy over 2,048 samples. Centering the log energies reduces the effect of gain. Each candidate gets a score from corresponding frames in sequence. The app suggests up to three nonoverlapping passages. The slider covers every complete start window, including overlaps.

## What I tested

Each of 12 seeded trials places a 10 second query in 48 seconds of noise at either 5 or 30 seconds. The correct copy has 60% gain and added noise. The other candidate is the original signal with the halves exchanged. A win means scoring the correct copy strictly higher than the swapped copy.

| Method | Pairwise wins |
| --- | ---: |
| MuQ-MuLan, one embedding per 10 seconds | 0 / 12 |
| MuQ-MuLan, ordered half comparisons | 2 / 12 |
| TakeTrace, ordered 100 ms frames | 12 / 12 |

The browser method also located the correct start in all 12 full scans. Removing 891 samples from the beginning moved the target off the search grid. All 12 estimates stayed within 100 ms. MuQ was evaluated only on the two known candidate windows. For the half comparison I repeated each five-second half twice to fill the model input and averaged the two corresponding similarities.

This is a controlled stress test on synthetic noise. I designed it to expose timing errors. It says nothing about artist accuracy or general performance on music. Repetition, speed changes and nearly constant sounds can give misleading results. I would verify each cut by ear.

## Reproduce

Run `node test.js` with Node 24. The app itself has no package dependencies. Files are limited to 40 MB each and 10 minutes of decoded recording time. The browser decodes the whole file in memory before checking duration. Use trusted files.

The optional research script requires Python 3.13, NumPy 2.6.0, ONNX Runtime 1.32.0 and Node. For noncommercial research under the [model license](https://huggingface.co/PGSCOM/MuQ-MuLan-large-onnx/tree/249eb659c2e7fbecee54cbdedc8e7eeb8c6f2ef7), place `mel.onnx` and `audio_q4.onnx` from that revision in a separate directory.

```sh
uv run --python 3.13 --with numpy==2.6.0 --with onnxruntime==1.32.0 python experiment.py path/to/models
```

Each line gives the seed, ordered target and decoy scores, then whole-window target and decoy scores. [Recorded scores](scores.csv) are rounded to five decimals.

## Credits and license

MIT for TakeTrace. The release includes no music, training data or model weights. [MuQ by Zhu et al.](https://arxiv.org/abs/2501.01108) and [PGSCOM's quantized ONNX conversion](https://huggingface.co/PGSCOM/MuQ-MuLan-large-onnx) are separate from the app. The MuQ-MuLan weights carry [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). I used the conversion unchanged.

Related work includes [audfprint by Dan Ellis](https://github.com/dpwe/audfprint) for landmark matching and [Singh et al. on neural audio fingerprinting](https://arxiv.org/abs/2511.05399).
