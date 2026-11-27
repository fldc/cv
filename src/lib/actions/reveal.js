export function reveal(node) {
  let timeoutId = null;

  const clearTimer = () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  const observer = new IntersectionObserver(
    (entries, currentObserver) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('show');

          currentObserver.unobserve(entry.target);
          clearTimer();
        }
      });
    },
    {
      rootMargin: '0px 0px 50px 0px',
    }
  );

  observer.observe(node);

  timeoutId = setTimeout(() => {
    timeoutId = null;
    if (node.getBoundingClientRect().top < 0) {
      node.classList.add('show', 'show-no-animation');
      observer.disconnect();
    }
  }, 50);

  return {
    destroy() {
      clearTimer();
      observer.disconnect();
    },
  };
}
