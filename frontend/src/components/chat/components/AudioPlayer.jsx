
import { useEffect, useRef, useState } from "react";
import { Play, Pause } from "lucide-react";

const bars = [
  10, 18, 26, 14, 32, 22, 38, 20, 30,
  16, 24, 34, 18, 28, 12, 25, 36, 20,
];

export default function AudioPlayer({ src }) {
  const audioRef = useRef(null);
  const isSeekingRef = useRef(false);

  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const update = () => setProgress(audio.currentTime);

    const loaded = () => {
      if (Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
    };

    const ended = () => {
      setPlaying(false);
      setProgress(0);
    };

    audio.addEventListener("timeupdate", update);
    audio.addEventListener("loadedmetadata", loaded);
    audio.addEventListener("ended", ended);

    return () => {
      audio.removeEventListener("timeupdate", update);
      audio.removeEventListener("loadedmetadata", loaded);
      audio.removeEventListener("ended", ended);
    };
  }, []);

  const toggle = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    try {
      if (audio.paused) {
        await audio.play();
        setPlaying(true);
      } else {
        audio.pause();
        setPlaying(false);
      }
    } catch (err) {
      console.error("Audio playback error:", err);
    }
  };

  // Convert the exact pointer position into playback time
  const seekToPosition = (e) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;

    const rect = e.currentTarget.getBoundingClientRect();

    const position = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left) / rect.width)
    );

    const newTime = position * duration;

    audio.currentTime = newTime;
    setProgress(newTime);
  };

  const handlePointerDown = (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;

    isSeekingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);

    seekToPosition(e);
  };

  const handlePointerMove = (e) => {
    if (!isSeekingRef.current) return;
    seekToPosition(e);
  };

  const handlePointerUp = () => {
    isSeekingRef.current = false;
  };

  // Keyboard accessibility
  const handleKeyDown = (e) => {
    if (!audioRef.current || !duration) return;

    let newTime = progress;

    if (e.key === "ArrowRight") newTime += 5;
    else if (e.key === "ArrowLeft") newTime -= 5;
    else if (e.key === "Home") newTime = 0;
    else if (e.key === "End") newTime = duration;
    else return;

    e.preventDefault();

    newTime = Math.max(0, Math.min(duration, newTime));

    audioRef.current.currentTime = newTime;
    setProgress(newTime);
  };

  const time = (value) => {
    if (!value || isNaN(value)) return "0:00";

    const min = Math.floor(value / 60);
    const sec = Math.floor(value % 60);

    return `${min}:${sec.toString().padStart(2, "0")}`;
  };

  const progressRatio = duration > 0 ? progress / duration : 0;

  return (
    <div className="flex min-w-55 max-w-65 items-center gap-3">
      <audio ref={audioRef} src={src} preload="metadata" />

      {/* Play button */}
      <button
        onClick={toggle}
        aria-label={playing ? "Pause audio" : "Play audio"}
        className="
          flex h-10 w-10 shrink-0 cursor-pointer
          items-center justify-center rounded-full
          bg-ink text-primary
          transition-all duration-200
           hover:bg-line-strong
        "
      >
        {playing ? (
          <Pause size={16} fill="black" />
        ) : (
          <Play size={16} fill="black" className="ml-0.5" />
        )}
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-1 pt-3 ">

        {/* Waveform */}
        <div
          role="slider"
          aria-label="Audio progress"
          aria-valuemin={0}
          aria-valuemax={Math.floor(duration)}
          aria-valuenow={Math.floor(progress)}
          aria-valuetext={`${time(progress)} of ${time(duration)}`}
          tabIndex={duration > 0 ? 0 : -1}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
          className=" 
            relative flex h-8 w-full select-none
            items-center gap-0.75
            cursor-pointer touch-none
            outline-none
            focus-visible:ring-2
            focus-visible:ring-brand/50
            rounded-sm
          "
        >
          {bars.map((height, i) => {
            const active =
              duration > 0 &&
              (i + 0.5) / bars.length <= progressRatio;

            return (
              <div
                key={i}
                className={`
                  min-w-0 flex-1 rounded-full
                  transition-colors duration-150
                  ${active ? "bg-brand-deep" : "bg-line-strong"}
                `}
                style={{ height }}
              />
            );
          })}
        </div>

        {/* Time */}
        <div className="flex justify-between font-mono text-xs text-ink">
          <span>{time(progress)}</span>
          <span>{time(duration)}</span>
        </div>
      </div>
    </div>
  );
}
