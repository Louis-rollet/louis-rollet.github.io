/**
 * React island around the blocky viewer. three.js is dynamically imported on
 * mount, and the island itself only hydrates when scrolled near
 * (client:visible) — other pages never pay for it.
 */
import { useEffect, useRef, useState } from 'react';
import type { BlockyViewer } from './blocky/viewer';

export interface ModelViewerProps {
  modelSrc: string;
  textureSrc: string | null;
  animations?: { name: string; src: string }[];
  /** Alternate texture skins, e.g. elemental weapon variants. */
  variants?: { name: string; src: string }[];
  label: string;
  height?: number;
  /** Show animation clip picker (dev harness / showcase pages). */
  showControls?: boolean;
}

export default function ModelViewer({
  modelSrc,
  textureSrc,
  animations = [],
  variants = [],
  label,
  height = 380,
  showControls = false,
}: ModelViewerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<BlockyViewer | null>(null);
  const [clips, setClips] = useState<string[]>([]);
  const [activeClip, setActiveClip] = useState<string>('');
  const [activeVariant, setActiveVariant] = useState<string>(variants[0]?.name ?? '');
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    const host = hostRef.current;
    if (!host) return;

    (async () => {
      try {
        const { createBlockyViewer } = await import('./blocky/viewer');
        const viewer = await createBlockyViewer(host, {
          modelSrc,
          textureSrc,
          animations,
        });
        if (cancelled) {
          viewer.dispose();
          return;
        }
        viewerRef.current = viewer;
        setClips(viewer.clips);
        setActiveClip(viewer.clips.includes('idle') ? 'idle' : (viewer.clips[0] ?? ''));
        setState('ready');
      } catch (error) {
        console.error('[ModelViewer]', label, error);
        if (!cancelled) setState('error');
      }
    })();

    return () => {
      cancelled = true;
      viewerRef.current?.dispose();
      viewerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelSrc, textureSrc]);

  if (state === 'error') {
    return (
      <div className="mv-fallback" style={{ height }} role="img" aria-label={label}>
        <span>⚠ {label} — model preview unavailable</span>
      </div>
    );
  }

  return (
    <figure className="mv" style={{ margin: 0 }}>
      <div
        ref={hostRef}
        className="mv-canvas"
        style={{ height, position: 'relative', cursor: 'grab' }}
        aria-label={`Interactive 3D model: ${label}. Drag to rotate.`}
      >
        {state === 'loading' && (
          <span
            className="mv-loading"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              color: 'var(--text-muted)',
              fontSize: '0.9rem',
            }}
          >
            Summoning {label}…
          </span>
        )}
      </div>

      {state === 'ready' && showControls && (clips.length > 1 || variants.length > 1) && (
        <div
          className="mv-controls"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', paddingTop: '0.6rem' }}
        >
          {clips.map((clip) => (
            <button
              key={clip}
              type="button"
              className="mv-chip"
              data-active={clip === activeClip}
              onClick={() => {
                viewerRef.current?.setClip(clip);
                viewerRef.current?.setPlaying(true);
                setActiveClip(clip);
              }}
            >
              {clip}
            </button>
          ))}
          {variants.map((variant) => (
            <button
              key={variant.name}
              type="button"
              className="mv-chip mv-chip-variant"
              data-active={variant.name === activeVariant}
              onClick={() => {
                void viewerRef.current?.setTexture(variant.src);
                setActiveVariant(variant.name);
              }}
            >
              {variant.name}
            </button>
          ))}
        </div>
      )}

      <figcaption className="visually-hidden">{label}</figcaption>
    </figure>
  );
}
