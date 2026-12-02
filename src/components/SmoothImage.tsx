import { useLayoutEffect, useRef, useState, type ImgHTMLAttributes } from 'react';
import { Skeleton, type SkeletonShape, type SkeletonSurface } from './Skeleton';

export interface SmoothImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  skeletonShape?: SkeletonShape;
  skeletonSurface?: SkeletonSurface;
  skeletonClassName?: string;
  framed?: boolean;
  frameClassName?: string;
  priority?: boolean;
}

export function SmoothImage({
  src,
  className,
  style,
  loading,
  decoding = 'async',
  fetchPriority,
  priority = false,
  skeletonShape = 'inherit',
  skeletonSurface = 'default',
  skeletonClassName,
  framed = false,
  frameClassName,
  onLoad,
  onError,
  ...rest
}: SmoothImageProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loadedSrc, setLoadedSrc] = useState<string>();
  const [failedSrc, setFailedSrc] = useState<string>();

  const isLoaded = !!src && loadedSrc === src;
  const isFailed = !!src && failedSrc === src;
  const isLoading = !!src && !isLoaded && !isFailed;

  useLayoutEffect(() => {
    const node = imgRef.current;
    if (src && node && node.complete && node.naturalWidth > 0) {
      setLoadedSrc(src);
    }
  }, [src]);

  const effectiveLoading = priority ? 'eager' : loading;
  const effectiveFetchPriority = fetchPriority ?? (priority ? 'high' : undefined);
  const mergedClassName = className ? `smooth-img ${className}` : 'smooth-img';

  const content = (
    <>
      {isLoading && (
        <Skeleton
          fill
          shape={skeletonShape}
          surface={skeletonSurface}
          className={skeletonClassName}
        />
      )}
      <img
        {...rest}
        ref={imgRef}
        src={src}
        className={mergedClassName}
        style={style}
        loading={effectiveLoading}
        decoding={decoding}
        fetchPriority={effectiveFetchPriority}
        data-loading={isLoading ? 'true' : undefined}
        onLoad={event => {
          if (src) setLoadedSrc(src);
          onLoad?.(event);
        }}
        onError={event => {
          if (src) setFailedSrc(src);
          onError?.(event);
        }}
      />
    </>
  );

  if (framed) {
    return (
      <span className={frameClassName ? `smooth-img-frame ${frameClassName}` : 'smooth-img-frame'}>
        {content}
      </span>
    );
  }

  return content;
}
