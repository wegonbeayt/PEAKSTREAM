import { useEffect, useRef, useState } from "react";

/** Turns true once the element is close to the screen, so its data can load just in time. */
export function useNearViewport<T extends Element>() {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: "600px" }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return { ref, near };
}
