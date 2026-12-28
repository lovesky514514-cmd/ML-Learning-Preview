"""将课程时间轴转换为固定长度的普通话 MP3。模型只在构建时加载。"""
import argparse
import json
import re
import subprocess
import tempfile
from pathlib import Path

import imageio_ffmpeg
import numpy as np
import sherpa_onnx
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
parser = argparse.ArgumentParser()
parser.add_argument("model_dir", type=Path)
args = parser.parse_args()
model = args.model_dir
source = (ROOT / "src/model.ts").read_text(encoding="utf-8")
rows = re.findall(r'\[(\d+),(\d+),(".*?")\]', source)
beats = [(int(a), int(b), json.loads(text)) for a, b, text in rows]
assert len(beats) == 10 and beats[0][0] == 0 and beats[-1][1] == 118
assert all(beats[i][1] == beats[i+1][0] for i in range(len(beats)-1))

config = sherpa_onnx.OfflineTtsConfig(
    model=sherpa_onnx.OfflineTtsModelConfig(
        vits=sherpa_onnx.OfflineTtsVitsModelConfig(
            model=str(model / "model.onnx"),
            lexicon=str(model / "lexicon.txt"),
            tokens=str(model / "tokens.txt"),
        ),
        provider="cpu", num_threads=2, debug=False,
    ),
    max_num_sentences=1,
)
assert config.validate()
engine = sherpa_onnx.OfflineTts(config)
rate = engine.sample_rate
track = np.zeros(118 * rate, dtype=np.float32)
output = ROOT / "public/audio"
output.mkdir(parents=True, exist_ok=True)
report = []
with tempfile.TemporaryDirectory() as scratch:
    scratch = Path(scratch)
    for i, (start, end, text) in enumerate(beats):
        # 明确技术术语读法，避免模型误读英文缩写。
        text = text.replace("ReLU", "瑞鲁")
        if hasattr(sherpa_onnx, "GenerationConfig"):
            generation = sherpa_onnx.GenerationConfig()
            generation.sid = 0
            generation.speed = 1.0
            audio = engine.generate(text, generation)
        else:
            audio = engine.generate(text, sid=0, speed=1.0)
        samples = np.asarray(audio.samples, dtype=np.float32)
        assert samples.size > rate and np.isfinite(samples).all()
        # 保留每段开头及结尾的呼吸间隙，不截断讲解。
        peak = float(np.max(np.abs(samples)))
        assert peak > .02
        samples = samples * (.85 / peak)
        available = end-start-.55
        raw = len(samples)/rate
        if raw > available:
            tempo = raw/available
            assert tempo < 2.0, f"第 {i+1} 段时长超出过多: {raw:.2f}s"
            input_wav = scratch / "cue.wav"
            result_wav = scratch / "fit.wav"
            sf.write(input_wav, samples, rate)
            subprocess.run([FFMPEG,"-y","-v","error","-i",str(input_wav),
                            "-af",f"atempo={tempo:.6f}",str(result_wav)],check=True)
            samples, sr = sf.read(result_wav, dtype="float32")
            assert sr == rate
        offset = int((start+.08)*rate)
        assert offset+len(samples) <= end*rate
        track[offset:offset+len(samples)] = samples
        rms = float(np.sqrt(np.mean(samples**2)))
        assert rms > .004
        report.append({"cue":i+1,"start":start,"end":end,"speech_seconds":round(len(samples)/rate,3),"rms":round(rms,5)})
    wav = scratch / "narration.wav"
    sf.write(wav, track, rate)
    mp3 = output / "narration.mp3"
    subprocess.run([FFMPEG,"-y","-v","error","-i",str(wav),"-codec:a","libmp3lame","-b:a","80k",str(mp3)],check=True)
    # 解码 MP3 检查音轨的实际采样数量，避免依赖系统 ffprobe。
    decoded = subprocess.check_output([FFMPEG,"-v","error","-i",str(mp3),
                                      "-f","s16le","-ac","1","-ar",str(rate),"-"])
    duration = len(decoded)/(2*rate)
    assert abs(duration-118)<.2
    assert mp3.stat().st_size>100000
    print(json.dumps({"duration":duration,"bytes":mp3.stat().st_size,"cues":report},ensure_ascii=False,indent=2))
    (output/"manifest.json").write_text(json.dumps({"duration":duration,"cues":report},ensure_ascii=False,indent=2),encoding="utf-8")
