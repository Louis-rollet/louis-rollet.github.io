/**
 * React island around the three.js model viewer. three.js is dynamically imported on
 * mount, and the island itself only hydrates when scrolled near
 * (client:visible) — other pages never pay for it.
 */
import { useEffect, useRef, useState } from 'react';
import type { ModelViewerHandle } from './blocky/viewer';

const EMPTY_VARIANTS: { name: string; src: string }[] = [];

export interface ModelViewerProps {
  modelSrc: string;
  textureSrc: string | null;
  /** Alternate texture skins, e.g. elemental weapon variants. */
  variants?: { name: string; src: string }[];
  label: string;
  height?: number;
  /** Show variant skin picker. */
  showControls?: boolean;
  /** Localizable microcopy (defaults English). */
  loadingLabel?: string;
  unavailableLabel?: string;
}

export default function ModelViewer({
  modelSrc,
  textureSrc,
  variants = EMPTY_VARIANTS,
  label,
  height = 380,
  showControls = false,
  loadingLabel = 'Loading',
  unavailableLabel = 'model preview unavailable',
}: ModelViewerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<ModelViewerHandle | null>(null);
  const [activeVariant, setActiveVariant] = useState<string>(
    variants.find((variant) => variant.src === textureSrc)?.name ?? ''
  );
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    setActiveVariant(variants.find((variant) => variant.src === textureSrc)?.name ?? '');
  }, [modelSrc, textureSrc, variants]);

  useEffect(() => {
    let cancelled = false;
    const host = hostRef.current;
    if (!host) return;

    setState('loading');

    (async () => {
      try {
        const { createModelViewer } = await import('./blocky/viewer');
        const viewer = await createModelViewer(host, {
          modelSrc,
          textureSrc,
        });
        if (cancelled) {
          viewer.dispose();
          return;
        }
        viewerRef.current = viewer;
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
        <span>⚠ {label} — {unavailableLabel}</span>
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
            {loadingLabel} {label}…
          </span>
        )}
      </div>

      {state === 'ready' && showControls && variants.length > 1 && (
        <div
          className="mv-controls"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', paddingTop: '0.6rem' }}
        >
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
