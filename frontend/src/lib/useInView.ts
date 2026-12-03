import { useEffect, useRef, useState } from "react";

// True once the element has come into view (and stays true), to start a one-time
// entrance animation when the visitor scrolls to it, not when the page loads.
export const useInView = <T extends Element>(threshold = 0.35) => {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setSeen(true);
      },
      { threshold },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [seen, threshold]);

  return { ref, seen };
};
