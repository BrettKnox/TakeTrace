"use strict";
const el = (id) => document.getElementById(id);
let query, recording, result, frameIndex, audio, player, choosing;
function stamp(s) {
  const ticks = Math.round(s * 10);
  return (
    String(Math.floor(ticks / 600)).padStart(2, "0") +
    ":" +
    ((ticks % 600) / 10).toFixed(1).padStart(4, "0")
  );
}
function surface(id) {
  const c = el(id);
  c.width = Math.round(c.clientWidth * devicePixelRatio);
  c.height = Math.round(c.clientHeight * devicePixelRatio);
  return [c.getContext("2d"), c.width, c.height];
}
function draw() {
  if (!result) return;
  const start = frameIndex * hop;
  const [ctx, w, h] = surface("wave");
  const x = (start * w) / recording.length,
    width = (query.length * w) / recording.length;
  ctx.fillStyle = "#334d38";
  ctx.fillRect(x, 0, width, h);
  ctx.fillStyle = "#bcfa89";
  for (const edge of [x, x + width - 2]) ctx.fillRect(edge, 0, 2, h);
  const step = 4 * devicePixelRatio;
  for (let i = 0; i < w; i += step) {
    let peak = 0;
    for (
      let j = Math.floor((i / w) * recording.length);
      j < Math.min(recording.length, ((i + step) / w) * recording.length);
      j++
    )
      peak = Math.max(peak, Math.abs(recording[j]));
    ctx.fillStyle = i >= x && i < x + width ? "#bcfa89" : "#689b97";
    const size = Math.max(2, Math.min(1, peak * 1.7) * h);
    ctx.fillRect(i, (h - size) / 2, step * 0.65, size);
  }
  const [line, a, b] = surface("trace");
  line.strokeStyle = "#ffb585";
  line.lineWidth = 2 * devicePixelRatio;
  line.beginPath();
  result.scores.forEach((s, i) =>
    line.lineTo((i * hop * a) / recording.length, (b * (1 - s)) / 2),
  );
  line.stroke();
  line.fillStyle = "#bcfa89";
  line.fillRect((start * a) / recording.length, 0, 3, b);
  for (const id of ["ref", "hit"]) {
    const [paint, width, height] = surface(id);
    const frames = fingerprint(
      id === "ref" ? query : recording.subarray(start, start + query.length),
    );
    const dx = width / frames.length,
      dy = height / 8;
    frames.forEach((frame, i) =>
      frame.forEach((value, j) => {
        paint.fillStyle =
          "rgba(188,250,137," +
          Math.max(0.035, Math.min(1, 0.26 + value)) +
          ")";
        paint.fillRect(dx * i, dy * j, Math.max(1, dx - 1), dy - 0.6);
      }),
    );
  }
}
function stop() {
  if (player) {
    player.stop();
    player = null;
  }
  el("playQ").textContent = "▶  Clip";
  el("playR").textContent = "▶  Passage";
}
function choose(frame) {
  stop();
  frameIndex = frame;
  const i = result.picks.findIndex((p) => p.frame === frame);
  const start = frame / 10;
  el("seek").value = frame;
  el("seek").setAttribute("aria-valuetext", stamp(start));
  el("score").value = result.scores[frame].toFixed(3);
  el("rank").textContent =
    i < 0
      ? "MANUAL SELECTION"
      : i === 0
        ? "CLOSEST PASSAGE"
        : "ALTERNATIVE " + i;
  el("time").textContent =
    stamp(start) + " → " + stamp(start + query.length / rate);
  Array.from(el("picks").children).forEach((button, j) =>
    button.setAttribute("aria-pressed", i === j),
  );
  draw();
}
el("seek").oninput = (e) => choose(Number(e.target.value));
function refresh(message) {
  stop();
  result = null;
  el("status").textContent = message;
  try {
    result = locate(query, recording);
  } catch (err) {
    el("status").textContent = err.message;
  }
  document.querySelector(".panel").hidden = !result;
  el("copy").disabled = !result;
  el("picks").replaceChildren();
  if (!result) return;
  el("ticks").replaceChildren();
  for (let i = 0; i <= 4; i++) {
    const tick = document.createElement("span");
    tick.textContent = stamp(((recording.length / rate) * i) / 4);
    el("ticks").append(tick);
  }
  result.picks.forEach(({ frame, score }, i) => {
    const button = document.createElement("button");
    const value = document.createElement("strong");
    button.textContent = "0" + (i + 1) + " / " + stamp(frame / 10);
    value.textContent = score.toFixed(3);
    button.append(value);
    button.onclick = () => choose(frame);
    el("picks").append(button);
  });
  el("seek").max = result.scores.length - 1;
  choose(result.picks[0].frame);
}
function demo() {
  ({ query, recording } = fixture());
  el("q").textContent = "Pulse study · 10 s";
  el("r").textContent = "Studio test · 48 s";
  refresh(
    "Demo / Synthetic noise. Find the quieter copy with its original timing. Start at low volume.",
  );
}
el("reset").onclick = demo;
for (const id of ["Q", "R"]) {
  el("pick" + id).onclick = () => {
    choosing = id;
    el("file").click();
  };
  el("play" + id).onclick = async () => {
    const button = el("play" + id),
      playing = button.textContent.includes("Stop");
    stop();
    if (playing) return;
    try {
      audio ??= new AudioContext();
      await audio.resume();
      if (!result) return;
      stop();
      const source = audio.createBufferSource(),
        gain = audio.createGain();
      const offset = frameIndex * hop;
      source.buffer = audio.createBuffer(1, query.length, rate);
      source.buffer.copyToChannel(
        id === "Q" ? query : recording.subarray(offset, offset + query.length),
        0,
      );
      gain.gain.value = 0.45;
      source.connect(gain).connect(audio.destination);
      source.onended = () => {
        if (player === source) {
          player = null;
          stop();
        }
      };
      source.start();
      player = source;
      button.textContent = "■  Stop";
    } catch {
      el("status").textContent =
        "Playback failed. Check browser audio permissions.";
    }
  };
}
el("file").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  e.target.value = "";
  const lock = (flag) =>
    ["pickQ", "pickR", "reset"].forEach((id) => (el(id).disabled = flag));
  lock(true);
  stop();
  el("status").textContent = "Decoding locally…";
  try {
    if (f.size > 40000000) throw Error("Choose a file under 40 MB.");
    const data = await new OfflineAudioContext(1, 1, rate).decodeAudioData(
      await f.arrayBuffer(),
    );
    const limit = choosing === "Q" ? 15 : 600;
    if (data.duration < 1 || data.duration > limit)
      throw Error("Choose audio between 1 and " + limit + " seconds.");
    const samples = data.getChannelData(0);
    if (choosing === "Q") query = samples;
    else recording = samples;
    el(choosing.toLowerCase()).textContent =
      f.name + " · " + data.duration.toFixed(1) + " s";
    refresh(
      "Local comparison / Start times sampled every 0.1 s. Check the highlighted passage by ear.",
    );
  } catch (error) {
    el("status").textContent =
      (error.name === "Error"
        ? error.message
        : "Unable to decode audio. Try WAV.") + " Previous selection retained.";
  } finally {
    lock(false);
  }
};
el("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(el("time").textContent);
    el("status").textContent = "Time range copied.";
  } catch {
    el("status").textContent =
      "Select the displayed time range to copy it manually.";
  }
};
window.addEventListener("resize", draw);
demo();
