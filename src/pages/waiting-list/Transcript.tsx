import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X, Play, Pause, Focus } from "lucide-react";
import { authorize } from "./access";
import { episodes, number, time } from "./episodes";
import EpisodeHandout from "./EpisodeHandout";
import { indexedTranscript, spokenWord } from "./readAlong";
import wordStarts from "./wordStarts.json";
import "./transcript.css";

type Props = {
  index: number;
  seconds: number;
  playing: boolean;
  loaded: boolean;
  toggle: () => void;
  close: () => void;
  pass: string | null;
};

// Render the words once. Only the marker changes as the recording plays.
const Script = memo(function Script({ paragraphs }: { paragraphs: string[][] }) {
  return (
    <>
      {paragraphs.map((words, p) => (
        <p key={p}>
          {words.map((word, i) => (
            <Fragment key={i}>
              {i > 0 && " "}
              <span data-word="">{word}</span>
            </Fragment>
          ))}
        </p>
      ))}
    </>
  );
});

export default function Transcript({ index, seconds, playing, loaded, toggle, close, pass }: Props) {
  const [text, setText] = useState("");
  const [failure, setFailure] = useState(false);
  const [attempt, retry] = useState(0);
  const [follow, setFollow] = useState(true);
  const [layout, remeasure] = useState(0);
  const pane = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const wordNodes = useRef<NodeListOf<HTMLElement> | null>(null);
  const { paragraphs, starts } = useMemo(() => indexedTranscript(text, wordStarts[index]), [text, index]);
  const active = starts ? spokenWord(starts, seconds) : -1;

  useEffect(() => {
    const request = new AbortController();
    async function fetchScript() {
      try {
        const { url } = await authorize(number(index) + ".txt", pass);
        const res = await fetch(url, { cache: "no-store", signal: request.signal });
        if (!res.ok || res.headers.get("content-type")?.includes("html")) throw Error();
        const next = await res.text();
        if (!next.trim()) throw Error();
        if (!request.signal.aborted) setText(next);
      } catch {
        if (!request.signal.aborted) setFailure(true);
      }
    }
    void fetchScript();
    return () => request.abort();
  }, [index, pass, attempt]);

  useLayoutEffect(() => {
    const article = copy.current;
    if (!article || !starts) return;
    wordNodes.current = article.querySelectorAll<HTMLElement>("[data-word]");
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => remeasure((v) => v + 1));
    observer?.observe(article);
    if (pane.current) observer?.observe(pane.current);
    let closed = false;
    document.fonts?.ready.then(() => {
      if (!closed) remeasure((v) => v + 1);
    });
    return () => {
      closed = true;
      observer?.disconnect();
      wordNodes.current = null;
    };
  }, [starts]);

  useLayoutEffect(() => {
    const word = wordNodes.current?.[active];
    const highlight = marker.current;
    const box = pane.current;
    if (!box || !highlight) return;
    if (!word) {
      highlight.hidden = true;
      return;
    }
    // Measure the word in the current font/width so the entire visual line
    // is highlighted even when it wraps differently on each phone or desktop.
    const top = word.offsetTop;
    const height = word.offsetHeight;
    const initial = highlight.hidden;
    highlight.hidden = false;
    highlight.style.transform = "translateY(" + top + "px)";
    highlight.style.height = height + "px";
    if (!follow) return;
    const y = top + (copy.current?.offsetTop || 0) - box.scrollTop;
    if (y < 8 || y + height > box.clientHeight - 12) {
      const target = box.scrollTop + y - box.clientHeight * 0.35;
      const instant =
        initial ||
        Math.abs(target - box.scrollTop) > box.clientHeight ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      box.scrollTo({ top: Math.max(0, target), behavior: instant ? "auto" : "smooth" });
    }
  }, [active, layout, follow, starts]);

  const pauseFollowing = () => {
    if (starts && follow) setFollow(false);
  };
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="reader-shade" />
        <Dialog.Content
          className="reader"
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            pane.current?.focus({ preventScroll: true });
          }}
        >
          <div className="reader-heading">
            <div>Episode {index + 1} · Transcript</div>
            <Dialog.Title>{episodes[index].title}</Dialog.Title>
            <Dialog.Close aria-label="Close transcript">
              <X size={22} />
            </Dialog.Close>
          </div>
          <div
            className="reader-scroll"
            ref={pane}
            tabIndex={0}
            role="region"
            aria-label="Episode transcript"
            onTouchMove={pauseFollowing}
            onWheel={pauseFollowing}
            onKeyDown={(e) => {
              if (["PageUp", "PageDown", "ArrowUp", "ArrowDown", "Home", "End", " "].includes(e.key))
                pauseFollowing();
            }}
            onPointerDown={(e) => {
              if (
                e.pointerType === "mouse" &&
                e.clientX >= e.currentTarget.getBoundingClientRect().left + e.currentTarget.clientWidth
              )
                pauseFollowing();
            }}
          >
            <EpisodeHandout index={index} />
            {failure ? (
              <p role="alert">
                We couldn’t open this transcript.{" "}
                <button
                  className="reader-retry"
                  onClick={() => {
                    setFailure(false);
                    retry((n) => n + 1);
                  }}
                >
                  Try again
                </button>
              </p>
            ) : !text ? (
              <p role="status">Opening transcript…</p>
            ) : (
              <div className="reader-copy" ref={copy}>
                <div ref={marker} className="reader-highlight" aria-hidden="true" hidden />
                <Script paragraphs={paragraphs} />
              </div>
            )}
          </div>
          <div className="reader-controls">
            <button
              className="reader-play"
              disabled={!loaded}
              onClick={toggle}
              aria-label={playing ? "Pause episode" : "Play episode"}
            >
              {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
            </button>
            <span className="reader-time">
              {time(Math.floor(seconds))} <span>/ {time(episodes[index].duration)}</span>
            </span>
            {starts && (
              <button className="reader-follow" aria-pressed={follow} onClick={() => setFollow((v) => !v)}>
                <Focus size={17} /> {follow ? "Following" : "Follow along"}
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
