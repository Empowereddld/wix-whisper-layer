import { useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { toast } from "sonner";
import { time } from "./episodes";
import peaks from "./samplePeaks.json";

// Peaks measured from the Episode 1 excerpt. Keep the bars narrow on larger screens.
function Waveform({ progress }: { progress: number }) {
  return (
    <span className="preview-wave" aria-hidden="true">
      {Object.entries(peaks).map(([size, values]) => (
        <span className={"preview-bars bars-" + size} key={size}>
          {values.map((height, i) => (
            <i
              key={i}
              style={{ height: Math.round(height * 100) + "%" }}
              className={i / values.length < progress ? "heard" : undefined}
            />
          ))}
        </span>
      ))}
    </span>
  );
}

export default function SamplePlayer({ src }: { src?: string }) {
  const player = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(188);
  if (!src) return null;
  const label = playing ? "Pause sample" : started ? "Resume sample" : "Listen to a sample";
  const progress = Math.min(1, elapsed / duration);
  function toggle() {
    const audio = player.current!;
    if (!audio.paused) audio.pause();
    else audio.play().catch(() => toast.error("The sample couldn’t play. Please try again."));
  }
  return (
    <div className="sample-player" role="group" aria-label="Free sample from Episode 1">
      <audio
        ref={player}
        preload="none"
        src={src}
        onLoadedMetadata={({ currentTarget: a }) => {
          if (Number.isFinite(a.duration) && a.duration > 0) setDuration(a.duration);
        }}
        onPlaying={() => {
          setPlaying(true);
          setStarted(true);
        }}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime)}
        onEnded={() => {
          setPlaying(false);
          setStarted(false);
          setElapsed(0);
          player.current!.currentTime = 0;
        }}
      />
      <button
        type="button"
        className="sample"
        aria-label={started ? label : label + ", 3 minutes 8 seconds"}
        onClick={toggle}
      >
        <span className="sample-icon" aria-hidden="true">
          <svg className="sample-rays" width="27" height="26" viewBox="0 0 27 26" fill="none">
            <path d="M3 20.5l6 1M8 7l6 6M21.5 2.5l1 6" stroke="#f4ac29" strokeWidth="3" strokeLinecap="round" />
          </svg>
          {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </span>
        <span className="sample-title">{label}</span>
        <span className="sample-time" aria-hidden="true">
          {started && <span>{time(elapsed)} / </span>}{time(duration)}
        </span>
        <Waveform progress={progress} />
      </button>
      {started && (
        <input
          className="sample-seek"
          type="range"
          aria-label="Sample position"
          aria-valuetext={time(elapsed) + " of " + time(duration)}
          min={0}
          max={Math.floor(duration)}
          value={Math.floor(elapsed)}
          onChange={(e) => {
            const t = e.currentTarget.valueAsNumber;
            player.current!.currentTime = t;
            setElapsed(t);
          }}
        />
      )}
    </div>
  );
}
