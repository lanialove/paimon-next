import type { CSSProperties } from 'react';

export type SkeletonShape = 'rect' | 'art' | 'card' | 'pill' | 'circle' | 'inherit';
export type SkeletonSurface = 'default' | 'subtle' | 'sunken';

export interface SkeletonProps {
  shape?: SkeletonShape;
  surface?: SkeletonSurface;
  fill?: boolean;
  width?: number | string;
  height?: number | string;
  aspectRatio?: number | string;
  className?: string;
  style?: CSSProperties;
}

export function Skeleton({
  shape = 'rect',
  surface = 'default',
  fill = false,
  width,
  height,
  aspectRatio,
  className,
  style,
}: SkeletonProps) {
  const classes = ['skeleton'];
  if (shape !== 'rect') classes.push(`skeleton--${shape}`);
  if (surface !== 'default') classes.push(`skeleton--${surface}`);
  if (fill) classes.push('skeleton--fill');
  if (className) classes.push(className);

  const mergedStyle: CSSProperties | undefined =
    width !== undefined || height !== undefined || aspectRatio !== undefined || style
      ? {
          ...(width !== undefined ? { width } : {}),
          ...(height !== undefined ? { height } : {}),
          ...(aspectRatio !== undefined ? { aspectRatio } : {}),
          ...style,
        }
      : undefined;

  return <span aria-hidden="true" className={classes.join(' ')} style={mergedStyle} />;
}
