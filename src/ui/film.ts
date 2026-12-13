/**
 * @file: film.ts
 * @description: The scrubbed one-shot V1 → V5 → V6a → V6b → V6b2 → V7 → V7b on a fixed layer over the canvas; each clip starts on the last frame of the one before, so the joins are hard cuts
 * @dependencies: public/media (clips and posters, all-intra 720p), page.css (.film, .film__caption)
 * @created: 2026-12-13
 */
const FPS = 24;
export const CLIPS = [
  { name: 'V1-lobby', duration: 4 },
  { name: 'V5-lift', duration: 4 },
  { name: 'V6a-corridor', duration: 4 },
  { name: 'V6b-door', duration: 51 / FPS },
  { name: 'V6b2-hall', duration: 73 / FPS },
  { name: 'V7-terrace', duration: 4 },
  { name: 'V7b-railing', duration: 4 },
];
export const TOTAL = CLIPS.reduce((sum, clip) => sum + clip.duration, 0);

export const createFilm = (host: HTMLElement) => {
  const root = document.createElement('div');
  root.className = 'film';
  root.setAttribute('aria-hidden', 'true');

  const pending = new Map<HTMLVideoElement, number>();
  const apply = (video: HTMLVideoElement) => {
    const time = pending.get(video);
    if (time !== undefined && !video.seeking && Math.abs(video.currentTime - time) > 0.001) video.currentTime = time;
  };

  const videos = CLIPS.map((clip) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'none';
    video.poster = `${import.meta.env.BASE_URL}media/${clip.name}-poster.webp`;
    // seeks queue up while one is in flight; only the latest target is kept
    video.addEventListener('seeked', () => apply(video));
    video.addEventListener('loadedmetadata', () => apply(video));
    root.append(video);
    return video;
  });
  // the caption is a visual echo of the section's figcaptions, which stay as the readable text
  const caption = document.createElement('p');
  caption.className = 'film__caption';
  root.append(caption);
  host.append(root);

  const load = (index: number) => {
    const video = videos[index];
    if (!video || video.src) return;
    video.preload = 'auto';
    video.src = `${import.meta.env.BASE_URL}media/${CLIPS[index].name}.mp4`;
  };

  let current = -1;

  return {
    /** starts the download of V1 ahead of the seam */
    prepare: () => load(0),
    setShown(shown: boolean) {
      root.classList.toggle('is-shown', shown);
    },
    /** amount 0–1: how far the caption has slid in */
    setCaption(text: string, amount: number) {
      if (caption.textContent !== text) caption.textContent = text;
      caption.style.setProperty('--caption', String(amount));
    },
    /** 0–1 across the whole chain */
    setProgress(progress: number) {
      let time = Math.min(Math.max(progress, 0), 1) * TOTAL;
      let index = 0;
      while (index < CLIPS.length - 1 && time >= CLIPS[index].duration) {
        time -= CLIPS[index].duration;
        index += 1;
      }
      const video = videos[index];
      load(index);
      load(index + 1);
      // the last frame, not the end, so a clip never shows its ended state
      pending.set(video, Math.min(time, CLIPS[index].duration - 0.5 / FPS));
      apply(video);
      if (index !== current) {
        videos[current]?.removeAttribute('data-active');
        video.setAttribute('data-active', '');
        current = index;
      }
    },
  };
};
