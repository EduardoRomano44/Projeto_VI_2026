import { useEffect, useState } from 'react';

// Content-box size of the element in `ref`, kept up to date with a ResizeObserver; 0×0 until first measured.
export default function useElementSize(ref, enabled = true) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!enabled || !ref.current) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      setSize((current) => (current.width === width && current.height === height ? current : { width, height }));
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref, enabled]);
  return size;
}
