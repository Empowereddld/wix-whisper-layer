import danAndDaria from "@/assets/dan-and-daria.webp";

// Paper folds echo the plane on the Story Pros book.
export function Flight() {
  return (
    <svg aria-hidden="true" className="sp-flight" viewBox="0 0 336 174" fill="none">
      <path d="M-8 94C35 51 156 57 149 116C142 171 62 133 85 92C104 58 168 118 226 69"
        stroke="#a38ada" strokeWidth="2.8" strokeDasharray="6 10" strokeLinecap="round" />
      <g transform="rotate(-12 264 48)">
        <path fill="#ffc234" d="m207 34 109-18-68 40z" />
        <path fill="#e88e0f" d="m248 56 68-40-71 64z" />
        <path fill="#a25a16" d="m245 80 14-26 16 7z" />
        <path fill="#ffca37" d="m258 53 58-37-32 61z" />
        <path fill="#ffea93" d="m207 34 109-18-101 21z" />
        <path fill="#ffdc64" d="m258 53 58-37-47 47z" />
      </g>
      <path fill="#8863d7" d="M187 23q2 13 12 14-10 2-12 14-2-12-12-14 10-1 12-14Z"/>
      <path fill="#ffb921" d="M277 108q1 8 9 10-8 2-9 10-1-8-9-10 8-2 9-10Z"/>
    </svg>
  );
}

export function StarTrail() {
  return (
    <svg aria-hidden="true" className="sp-stars" viewBox="0 0 280 153" fill="none">
      <path d="M71 103c60 54 92 1 88-20-6-36-61-28-47 7 19 45 131-58 187-27"
        stroke="#aa8bdd" strokeWidth="2.7" strokeDasharray="6 10" strokeLinecap="round"/>
      <path fill="#ffbf27" d="M56 18c1-5 6-5 8 0l9 17 19 3c5 1 6 6 2 9L80 61l3 19c1 5-3 7-7 5L59 76l-18 9c-5 2-8-1-7-5l4-20-14-14c-3-4-1-8 3-8l20-3z" transform="rotate(14 58 50)"/>
      <path stroke="#ffed95" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" d="m35 38 17 1 13-16"/>
      <path fill="#9a74e7" d="M110 8q2 14 15 16-13 2-15 16-3-14-16-16 13-2 16-16Z"/>
      <path fill="#eb80a3" d="M30 100q2 10 11 12-9 2-11 12-2-10-12-12 10-2 12-12Z" />
    </svg>
  );
}

const art = [
  <path fill="#f5a616" d="M10.2 3q1.7-3 3.4 0l2.2 4.7 5.2.8q3.6.5 1.1 3l-3.8 3.8.9 5.3q.5 3.4-2.6 1.8l-4.8-2.6-4.8 2.5q-3 1.6-2.5-1.8l1-5.4L2 11.4q-2.5-2.5 1-3l5.2-.7Z"/>,
  <path fill="#ed6b91" d="M12 21.8C4 16.5 1 12.6 1 8.3 1 2 8 0 12 5.5 16 0 23 2 23 8.3c0 4.3-3 8.2-11 13.5Z"/>,
  <g fill="#8863dc"><path d="M8.7 5Q9.5 13 17 14q-7.5 1-8.3 9Q7 15 0 14q7-1 8.7-9Z"/><path d="M18 0q.7 5.5 6 6.5Q19 7 18 13q-1-6-6-6.5Q17 5 18 0Z"/></g>,
  <g><path fill="#32ad9c" d="M12 5C15-2 23 4 19 9c8 1 5 10-1 8 1 8-10 8-10 1-7 3-10-7-4-8-5-6 5-11 8-5Z"/><circle cx="12" cy="12" r="3.5" fill="#ffedab"/></g>,
  <g><path fill="#687ad8" d="m1 10 22-8-6 20-6-7-4 4 .2-6Z"/><path fill="#fff" d="M7 13 21 4 10 15l-3 4Z" opacity=".85"/></g>,
];

export function Mark({ index }: { index: number }) {
  return <svg aria-hidden="true" className="sp-mark" viewBox="0 0 24 24">{art[index % art.length]}</svg>;
}

export function Horizon() {
  return (
    <div className="sp-horizon" aria-hidden="true">
      <svg viewBox="0 0 1000 160" preserveAspectRatio="none">
        <path fill="#ddd0ff" d="M0 3Q62 0 97 48Q192 20 236 98Q365 64 446 132H574Q679 65 767 92Q807 32 890 65Q917 3 1000 1V160H0Z"/>
        <path fill="#eee7ff" d="M0 53Q26 41 67 74Q133 48 186 109Q302 99 390 144H630Q722 94 808 113Q853 61 925 83Q946 50 1000 46V160H0Z"/>
      </svg>
      <div className="sp-cast">
        <div className="sp-dan"><img src={danAndDaria} alt="" width="1436" height="1257"/></div>
        <div className="sp-daria"><img src={danAndDaria} alt="" width="1436" height="1257"/></div>
      </div>
      <svg viewBox="0 0 1000 160" preserveAspectRatio="none">
        <path fill="#fff" d="M0 107Q42 81 89 119Q133 99 191 130Q244 110 301 142Q335 129 399 144Q480 153 580 146Q646 127 708 139Q772 108 826 128Q887 97 930 119Q972 86 1000 99V160H0Z"/>
      </svg>
    </div>
  );
}
