"use client";

import { useEffect } from "react";

/**
 * Makes H.M TV usable with a TV remote (Google TV, Android TV, Hisense VIDAA, Samsung, LG):
 * arrow keys move between buttons and tiles, OK/Enter presses, Back goes back or leaves full screen.
 * TV mode switches on automatically on TV browsers, inside the Android TV app, or with ?tv=1.
 */
const TV_UA = /Android TV|GoogleTV|AFT|BRAVIA|SMART-TV|SmartTV|Tizen|Web0S|webOS|VIDAA|Hisense|HbbTV|CrKey|HMTV-TV/i;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const DIRS: Record<string, "up" | "down" | "left" | "right"> = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  Up: "up", Down: "down", Left: "left", Right: "right",
};
const BACK_KEYS = new Set(["GoBack", "BrowserBack", "Escape", "Back", "XF86Back"]);

function visible(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const s = getComputedStyle(el);
  return s.visibility !== "hidden" && s.display !== "none" && !el.closest("[aria-hidden='true'], [hidden]");
}

function candidates(): HTMLElement[] {
  const scope = (document.querySelector(".modal") as HTMLElement | null) ?? document.body;
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(visible);
}

function best(from: DOMRect, dir: "up" | "down" | "left" | "right", list: HTMLElement[], current: Element | null) {
  const cx = from.left + from.width / 2, cy = from.top + from.height / 2;
  let pick: HTMLElement | null = null, score = Infinity;
  for (const el of list) {
    if (el === current || el.contains(current)) continue;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const dx = x - cx, dy = y - cy;
    let main: number, cross: number;
    if (dir === "right") { if (r.left < from.right - 4 || dx <= 0) continue; main = r.left - from.right; cross = Math.abs(dy); }
    else if (dir === "left") { if (r.right > from.left + 4 || dx >= 0) continue; main = from.left - r.right; cross = Math.abs(dy); }
    else if (dir === "down") { if (r.top < from.bottom - 4 || dy <= 0) continue; main = r.top - from.bottom; cross = Math.abs(dx); }
    else { if (r.bottom > from.top + 4 || dy >= 0) continue; main = from.top - r.bottom; cross = Math.abs(dx); }
    const s = Math.max(main, 0) + cross * 2.5;
    if (s < score) { score = s; pick = el; }
  }
  return pick;
}

function isTyping(el: Element | null) {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) return !["checkbox", "radio", "button", "submit", "range"].includes(el.type);
  return (el as HTMLElement).isContentEditable;
}

export function TvMode() {
  useEffect(() => {
    const root = document.documentElement;
    const params = new URLSearchParams(location.search);
    if (params.get("tv") === "1") localStorage.setItem("hmtv.tv", "1");
    if (params.get("tv") === "0") localStorage.removeItem("hmtv.tv");
    const tv = TV_UA.test(navigator.userAgent) || localStorage.getItem("hmtv.tv") === "1";
    if (tv) root.classList.add("tv", "keynav");

    const onKey = (e: KeyboardEvent) => {
      const dir = DIRS[e.key];
      const active = document.activeElement as HTMLElement | null;

      if (BACK_KEYS.has(e.key) || (e.key === "Backspace" && !isTyping(active))) {
        if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); e.preventDefault(); return; }
        if (document.querySelector(".modal")) return; // the modal closes itself on Escape
        if (e.key !== "Escape" && history.length > 1) { history.back(); e.preventDefault(); }
        return;
      }
      if (!dir) return;
      root.classList.add("keynav");
      if (document.fullscreenElement) return; // let the video use arrows (seek / volume)
      if (active && isTyping(active)) {
        if (dir === "left" || dir === "right") return; // move the text cursor
      }
      if (active instanceof HTMLSelectElement) return;

      const list = candidates();
      if (!list.length) return;
      let next: HTMLElement | null = null;
      if (!active || active === document.body || !visible(active)) {
        next = list.find((el) => el.getBoundingClientRect().top >= 0) ?? list[0];
      } else {
        next = best(active.getBoundingClientRect(), dir, list, active);
      }
      if (next) {
        e.preventDefault();
        next.focus({ preventScroll: true });
        next.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
        if (dir === "up" && next.getBoundingClientRect().top < 90) window.scrollBy({ top: -120, behavior: "smooth" });
        if (dir === "down" && next.getBoundingClientRect().bottom > innerHeight - 110) window.scrollBy({ top: 140, behavior: "smooth" });
      } else if (dir === "up") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    };
    const onPointer = () => { if (!root.classList.contains("tv")) root.classList.remove("keynav"); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, []);
  return null;
}
