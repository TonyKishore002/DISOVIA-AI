/** Disovia mark: an open door (D) with a path leading out of it. */
export const Mark = () => <svg viewBox="0 0 44 44" aria-hidden="true"><path d="M4 3h15c11 0 21 8 21 19s-10 19-21 19H4V29c9 0 15-3 15-7S13 15 4 15Z" fill="#ffcf31" /><circle cx="8" cy="22" r="4" fill="#000" /></svg>;
export const Logo = () => <><Mark /><span><b>Disovia</b><span>Career guidance</span></span></>;

const f = { fill: "none", stroke: "#ffcf31", strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const y = { fill: "#ffcf31" };
/** Line-and-fill illustrations in the same manner as the reference cards, drawn for this project. */
export const Art = {
  person: () => <svg viewBox="0 0 106 86" aria-hidden="true"><path d="M6 80c0-20 14-32 34-32s34 12 34 32Z" {...f} /><circle cx="40" cy="24" r="18" {...f} /><path d="m84 6 5 13 13 5-13 5-5 13-5-13-13-5 13-5Z" {...y} /></svg>,
  compass: () => <svg viewBox="0 0 106 86" aria-hidden="true"><circle cx="46" cy="43" r="38" {...f} /><path d="M46 5v7M46 74v7M8 43h7M77 43h7" {...f} /><path d="m62 25-9 24-24 11 10-25Z" {...y} /></svg>,
  book: () => <svg viewBox="0 0 106 86" aria-hidden="true"><path d="M51 18C40 9 24 7 5 9v60c19-2 35 0 46 9 11-9 27-11 46-9V9c-19-2-35 0-46 9Z" {...f} /><path d="M61 25c7-4 15-6 26-6v38c-10 0-18 1-26 5Z" {...y} /><path d="M16 23c9 0 17 1 24 4M16 37c9 0 17 1 24 4" {...f} /></svg>,
  campus: () => <svg viewBox="0 0 106 86" aria-hidden="true"><path d="M6 32 50 6l44 26ZM12 32v44M88 32v44M4 78h92M28 40v30M72 40v30" {...f} /><path d="M39 44h22v34H39z" {...y} /></svg>,
  chat: () => <svg viewBox="0 0 106 86" aria-hidden="true"><path d="M12 6h58c5 0 8 3 8 8v28c0 5-3 8-8 8H34L18 64V50h-6c-5 0-8-3-8-8V14c0-5 3-8 8-8Z" {...f} /><path d="M50 58h36c0-1 6-1 6-6V34c5 0 10 2 10 8v20c0 5-3 8-8 8h-3v11L77 70H58c-5 0-8-3-8-8Z" {...y} /><path d="M18 21h44M18 34h28" {...f} /></svg>,
};
