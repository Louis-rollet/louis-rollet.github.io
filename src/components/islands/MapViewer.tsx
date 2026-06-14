/**
 * Pan/zoom viewer for the real BetterMap world map. Pointer drag, wheel
 * zoom, two-finger pinch and double-tap/click zoom — no library needed for
 * a single large image.
 */
import { useEffect, useRef, useState } from 'react';

export interface MapViewerProps {
  src: string;
  width: number;
  height: number;
  alt: string;
  /** Localizable loading microcopy (default English). */
  loadingLabel?: string;
}

interface View {
  x: number;
  y: number;
  scale: number;
}

export default function MapViewer({ src, width, height, alt, loadingLabel = 'Loading map…' }: MapViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<View>({ x: 0, y: 0, scale: 0 });
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchStart = useRef<{ dist: number; scale: number } | null>(null);

  const apply = () => {
    const img = imgRef.current;
    if (!img) return;
    const { x, y, scale } = viewRef.current;
    img.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  };

  const clamp = () => {
    const container = containerRef.current;
    if (!container) return;
    const view = viewRef.current;
    const rect = container.getBoundingClientRect();
    const minScale = Math.max(rect.width / width, rect.height / height);
    view.scale = Math.min(Math.max(view.scale, minScale), minScale * 12);
    const scaledW = width * view.scale;
    const scaledH = height * view.scale;
    view.x = Math.min(0, Math.max(view.x, rect.width - scaledW));
    view.y = Math.min(0, Math.max(view.y, rect.height - scaledH));
  };

  const zoomAt = (clientX: number, clientY: number, factor: number) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const view = viewRef.current;
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const prevScale = view.scale;
    view.scale *= factor;
    clamp();
    const applied = view.scale / prevScale;
    view.x = px - (px - view.x) * applied;
    view.y = py - (py - view.y) * applied;
    clamp();
    apply();
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const view = viewRef.current;
    view.scale = Math.max(rect.width / width, rect.height / height);
    view.x = (rect.width - width * view.scale) / 2;
    view.y = (rect.height - height * view.scale) / 2;
    clamp();
    apply();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height, loaded]);

  // a cached image can be complete before onLoad ever attaches (e.g. coming
  // back through a view transition) — without this the loading label sticks
  useEffect(() => {
    if (imgRef.current?.complete) setLoaded(true);
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault(); // dragging must pan the map, never select text
    containerRef.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinchStart.current = {
        dist: Math.hypot(a!.x - b!.x, a!.y - b!.y),
        scale: viewRef.current.scale,
      };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const current = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, current);

    if (pointers.current.size === 2 && pinchStart.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const center = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
      const target = (pinchStart.current.scale * dist) / pinchStart.current.dist;
      zoomAt(center.x, center.y, target / viewRef.current.scale);
    } else if (pointers.current.size === 1) {
      viewRef.current.x += current.x - prev.x;
      viewRef.current.y += current.y - prev.y;
      clamp();
      apply();
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
  };

  return (
    <div
      ref={containerRef}
      className="map-viewer"
      role="application"
      aria-label={`${alt} — drag to pan, scroll or pinch to zoom`}
      style={{
        position: 'relative',
        overflow: 'hidden',
        width: '100%',
        height: '100%',
        touchAction: 'none',
        cursor: 'grab',
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={(e) => {
        e.preventDefault();
        zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.15 : 1 / 1.15);
      }}
      onDoubleClick={(e) => zoomAt(e.clientX, e.clientY, 1.8)}
    >
      <img
        ref={imgRef}
        src={src}
        width={width}
        height={height}
        alt={alt}
        draggable={false}
        onLoad={() => setLoaded(true)}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          maxWidth: 'none',
          transformOrigin: '0 0',
          imageRendering: viewRef.current.scale > 1 ? 'pixelated' : 'auto',
          userSelect: 'none',
        }}
      />
      {!loaded && (
        <span
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            color: 'var(--text-muted)',
            pointerEvents: 'none',
          }}
        >
          {loadingLabel}
        </span>
      )}
    </div>
  );
}
