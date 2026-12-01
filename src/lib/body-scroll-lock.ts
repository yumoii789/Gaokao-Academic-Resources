export function lockBodyScroll(): () => void {
  const body = document.body;
  const root = document.documentElement;
  const previousOverflow = body.style.overflow;
  const previousPaddingRight = body.style.paddingRight;
  const previousOverscroll = root.style.overscrollBehavior;
  const scrollbarWidth = Math.max(0, window.innerWidth - root.clientWidth);
  if (scrollbarWidth > 0) {
    const currentPadding = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;
    body.style.paddingRight = String(currentPadding + scrollbarWidth) + 'px';
  }
  body.style.overflow = 'hidden';
  root.style.overscrollBehavior = 'none';
  return () => {
    body.style.overflow = previousOverflow;
    body.style.paddingRight = previousPaddingRight;
    root.style.overscrollBehavior = previousOverscroll;
  };
}
