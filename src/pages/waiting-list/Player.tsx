import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { authPath } from "@/lib/resourceReturn";
import { LISTEN_PATH } from "@/lib/waitingList";
import {
  Files,
  ListMusic,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  Download,
  AudioLines,
  FileText,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import Transcript from "./Transcript";
import EpisodeHandout from "./EpisodeHandout";
import { deliverResourceFile } from "@/lib/resourceFile";
import guide from "@/assets/waiting-list/guide.webp";
import workbook from "@/assets/waiting-list/workbook.webp";
import { authorize, GuideAccessRequired } from "./access";
import { episodes, time, number } from "./episodes";
import { Wave } from "./Wave";

const progressKey = "waiting-list-position-v1";
const speeds = [0.75, 1, 1.25, 1.5, 1.75, 2];

function readPosition() {
  try {
    const { index, seconds, rate } = JSON.parse(localStorage.getItem(progressKey) || "{}");
    if (
      Number.isInteger(index) &&
      episodes[index] &&
      Number.isFinite(seconds) &&
      seconds >= 0 &&
      seconds < episodes[index].duration
    )
      return {
        index: Number(index),
        seconds: Number(seconds),
        rate: speeds.includes(rate) ? Number(rate) : 1,
      };
  } catch {
    /* Device storage may be disabled. */
  }
  return { index: 0, seconds: 0, rate: 1 };
}

type Props = { pass: string | null; guestOnly: boolean; onAccessDenied: () => void };

export default function Player({ pass, guestOnly, onAccessDenied }: Props) {
  const [initial] = useState(readPosition);
  const [index, setIndex] = useState(initial.index);
  const [seconds, setSeconds] = useState(initial.seconds);
  const [speed, setSpeed] = useState(initial.rate);
  const [playing, setPlaying] = useState(false);
  const [papers, setPapers] = useState(false);
  const [transcript, setTranscript] = useState(false);
  const [failure, setFailure] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [retry, setRetry] = useState(0);
  const audio = useRef<HTMLAudioElement>(null);
  const resume = useRef(initial.seconds);
  const auto = useRef(false);
  const expiry = useRef(0);
  const currentRate = useRef(speed);
  const ep = episodes[index];

  function save(t: number, i = index) {
    try {
      localStorage.setItem(progressKey, JSON.stringify({ index: i, seconds: t, rate: currentRate.current }));
    } catch {
      /* playback remains available */
    }
  }
  function play(a: HTMLAudioElement) {
    a.play().catch((e) => {
      if (e.name === "NotAllowedError") toast.info("Tap play to continue listening.");
      else if (e.name !== "AbortError") setFailure(true);
    });
  }
  useEffect(() => {
    const a = audio.current!;
    let active = true;
    setLoaded(false);
    setPlaying(false);
    setFailure(false);
    authorize(number(index) + ".mp3", pass)
      .then(({ url, refreshAt }) => {
        if (!active) return;
        expiry.current = refreshAt;
        a.src = url;
        a.playbackRate = currentRate.current;
        if (resume.current > 0) a.currentTime = resume.current;
        setLoaded(true);
        if (auto.current) play(a);
        auto.current = false;
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof GuideAccessRequired) onAccessDenied();
        else setFailure(true);
      });
    return () => {
      active = false;
      a.pause();
      a.removeAttribute("src");
      a.load();
    };
  }, [index, pass, retry, onAccessDenied]);

  function select(i: number) {
    if (i < 0 || i >= episodes.length) return;
    if (i === index) {
      toggle();
      return;
    }
    audio.current?.pause();
    auto.current = true;
    resume.current = 0;
    setSeconds(0);
    setLoaded(false);
    save(0, i);
    setIndex(i);
  }
  function toggle() {
    const a = audio.current!;
    if (!a.paused) {
      a.pause();
      return;
    }
    if (Date.now() >= expiry.current) {
      auto.current = true;
      setRetry((x) => x + 1);
      return;
    }
    play(a);
  }
  function seek(t: number) {
    const position = Math.min(ep.duration - 0.1, Math.max(0, t));
    resume.current = position;
    setSeconds(position);
    save(position);
    audio.current!.currentTime = position;
  }
  async function download(asset: string, name: string) {
    const id = toast.loading("Preparing your file…");
    try {
      const { url } = await authorize(asset, pass, true);
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      if (!blob.size || blob.type.includes("html")) throw new Error();
      if (matchMedia("(pointer: coarse)").matches) {
        toast.success("Your file is ready.", {
          description: name,
          duration: Infinity,
          action: { label: "Save file", onClick: () => void deliverResourceFile(blob, name) },
        });
      } else await deliverResourceFile(blob, name);
    } catch {
      toast.error("Couldn’t download this file. Please check your access link.");
    } finally {
      toast.dismiss(id);
    }
  }
  async function openPdf(asset: string) {
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    try {
      const { url } = await authorize(asset, pass);
      if (tab) tab.location.replace(url);
      else window.location.assign(url);
    } catch {
      tab?.close();
      toast.error("Couldn’t open this PDF. Please check your access link.");
    }
  }
  return (
    <>
      <audio
        ref={audio}
        preload="metadata"
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={(e) => {
          if (e.currentTarget.getAttribute("src")) setFailure(true);
        }}
        onTimeUpdate={(e) => {
          const a = e.currentTarget;
          if (!loaded || a.readyState < 1 || a.ended || a.seeking) return;
          resume.current = a.currentTime;
          setSeconds(a.currentTime);
          save(a.currentTime);
        }}
        onEnded={() => {
          setPlaying(false);
          if (index < episodes.length - 1) select(index + 1);
          else seek(0);
        }}
      />
      {failure ? (
        <div className="playback-problem">
          <p role="alert">We couldn’t load this episode. Check your connection and try again.</p>
          <button className="cta" onClick={() => setRetry((x) => x + 1)}>
            Try again
          </button>
          <a href="mailto:hello@empowereddld.com">Contact Empowered DLD</a>
        </div>
      ) : !loaded ? (
        <p role="status">Opening episode {index + 1}…</p>
      ) : (
        <>
          <section className="player" aria-label="Audio player">
            <div className="landscape" />
            <div className="console">
              <div className="label">
                Episode {index + 1} of 10
                {!playing && seconds >= 1 && <span> · Resume at {time(seconds)}</span>}
              </div>
              <h2 aria-live="polite">{ep.title}</h2>
              <div className="wave">
                <span id="audioWave">
                  <Wave values={ep.wave} fraction={seconds / ep.duration} accent="#ffcb64" />
                </span>
                <input
                  id="seek"
                  type="range"
                  aria-label="Playback position"
                  aria-valuetext={time(seconds) + " of " + time(ep.duration)}
                  min="0"
                  max={ep.duration}
                  value={Math.floor(seconds)}
                  onChange={(e) => seek(Number(e.target.value))}
                />
              </div>
              <div className="times">
                <span>{time(seconds)}</span>
                <span>{time(ep.duration)}</span>
              </div>
              <div className="playerbtns">
                <button
                  disabled={index === 0}
                  aria-label="Previous episode"
                  onClick={() => select(index - 1)}
                >
                  <SkipBack fill="currentColor" />
                </button>
                <button className="jump" aria-label="Go back 15 seconds" onClick={() => seek(seconds - 15)}>
                  <RotateCcw />
                  <span>15</span>
                </button>
                <button id="play" aria-label={playing ? "Pause episode" : "Play episode"} onClick={toggle}>
                  {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
                </button>
                <button
                  className="jump"
                  aria-label="Go forward 15 seconds"
                  onClick={() => seek(seconds + 15)}
                >
                  <RotateCw />
                  <span>15</span>
                </button>
                <button
                  disabled={index === episodes.length - 1}
                  aria-label="Next episode"
                  onClick={() => select(index + 1)}
                >
                  <SkipForward fill="currentColor" />
                </button>
              </div>
              <div className="tools">
                <select
                  aria-label="Playback speed"
                  value={speed}
                  onChange={(e) => {
                    const rate = Number(e.target.value);
                    setSpeed(rate);
                    currentRate.current = rate;
                    audio.current!.playbackRate = rate;
                    save(seconds);
                  }}
                >
                  {speeds.map((v) => (
                    <option value={v} key={v}>
                      {v}×
                    </option>
                  ))}
                </select>
                <button onClick={() => setTranscript(true)}>
                  <FileText />
                  Transcript
                </button>
                <button
                  onClick={() => download(number(index) + ".mp3", number(index) + " - " + ep.title + ".mp3")}
                >
                  <Download />
                  Save MP3
                </button>
              </div>
              <EpisodeHandout index={index} />
            </div>
          </section>
          <div className="tabs">
            <button aria-pressed={!papers} onClick={() => setPapers(false)}>
              <ListMusic />
              Episodes <small>10</small>
            </button>
            <button aria-pressed={papers} onClick={() => setPapers(true)}>
              <Files />
              Printables <small>2</small>
            </button>
          </div>
          {papers ? (
            <div id="papers">
              <p>Read along, or print just the pages you want.</p>
              {[
                {
                  title: "Parent guide",
                  asset: "guide.pdf",
                  cover: guide,
                  description: "67 pages, including the workbook and resource links.",
                },
                {
                  title: "Workbook",
                  asset: "workbook.pdf",
                  cover: workbook,
                  description: "Print these 13 pages separately or find them on pages 54–66 of the guide.",
                },
              ].map((p) => (
                <div className="paper" key={p.asset}>
                  <img src={p.cover} alt="" />
                  <div>
                    <h3>{p.title}</h3>
                    <p>{p.description}</p>
                    <button onClick={() => openPdf(p.asset)}>
                      Open PDF <ExternalLink />
                    </button>
                    <button
                      onClick={() => download(p.asset, "While-Youre-on-a-Waiting-List-" + p.asset)}
                      aria-label={"Save " + p.title + " PDF"}
                    >
                      <Download />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div>
              {episodes.map((e, i) => (
                <button
                  key={e.title}
                  className={"track" + (index === i ? " selected" : "")}
                  aria-current={index === i}
                  aria-label={(playing && index === i ? "Pause " : "Play ") + (i + 1) + ". " + e.title}
                  onClick={() => select(i)}
                >
                  <span className="station">
                    {index === i ? playing ? <AudioLines /> : <Play fill="currentColor" /> : number(i)}
                  </span>
                  <span className="name">{e.title}</span>
                  <span className="seconds">{time(e.duration)}</span>
                </button>
              ))}
            </div>
          )}
          <p className="fine">
            Your place is saved in this browser. To listen offline, select an episode and tap Save MP3.
          </p>
          {guestOnly && (
            <p className="library-invite">
              Want this guide in My Library? <Link to={authPath("/hub/login", LISTEN_PATH)}>Sign in</Link> or{" "}
              <Link to={authPath("/hub/signup", LISTEN_PATH)}>create a free account</Link> and verify the email
              you used at checkout. You can always keep listening with your email link.
            </p>
          )}
        </>
      )}
      {transcript && !failure && (
        <Transcript
          key={index}
          index={index}
          seconds={seconds}
          pass={pass}
          playing={playing}
          loaded={loaded}
          toggle={toggle}
          close={() => setTranscript(false)}
        />
      )}
    </>
  );
}
