"use client";

import { useEffect } from "react";

export function TopicNavigation() {
  useEffect(() => {
    function revealTarget() {
      const target = document.getElementById(window.location.hash.slice(1));
      if (!target) return;
      let disclosure = target.parentElement?.closest<HTMLDetailsElement>("details:not([open])");
      if (!disclosure) return;

      while (disclosure) {
        disclosure.open = true;
        disclosure = disclosure.parentElement?.closest<HTMLDetailsElement>("details:not([open])");
      }
      target.scrollIntoView({ block: "start" });
    }

    function followCurrentHash(event: MouseEvent) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href^='#']") : null;
      if (link?.getAttribute("href") === window.location.hash) revealTarget();
    }

    revealTarget();
    window.addEventListener("hashchange", revealTarget);
    document.addEventListener("click", followCurrentHash);
    return () => {
      window.removeEventListener("hashchange", revealTarget);
      document.removeEventListener("click", followCurrentHash);
    };
  }, []);

  return null;
}
