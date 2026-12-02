import { useEffect, useState } from "react";

// Returns the id of the landing section currently under the navbar, or null near the
// top of the page (the hero) and on pages without these sections.
export const useActiveSection = (ids: string[]) => {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join(",");

  useEffect(() => {
    const update = () => {
      // A line a third of the way down the screen: the section crossing it is "current".
      // Every section of the page counts, also those without a navbar link (today at the
      // clinic, booking): while one of those is current, no link is marked.
      const line = window.innerHeight / 3;
      const wanted = new Set(key.split(","));
      let current: string | null = null;
      for (const section of document.querySelectorAll<HTMLElement>("section[id]")) {
        if (section.getBoundingClientRect().top <= line) current = section.id;
      }
      if (current && !wanted.has(current)) current = null;
      setActive(current);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [key]);

  return active;
};
