/** The question at the end of a post: did you like it? Other pages do not have it. */

export type Opinion = 'post_like' | 'post_dislike';

/** Posts that this browser has answered about, so that nobody is asked twice. */
const answeredKey = (post: string): string => `opinion-${post}`;

const box = document.querySelector<HTMLElement>('#opinion');
const post = box?.dataset.post ?? '';
const thanks = box?.querySelector<HTMLElement>('.thanks');
const why = box?.querySelector<HTMLElement>('.why');
const buttons = box?.querySelectorAll<HTMLButtonElement>('[data-opinion]') ?? [];
const reasons = box?.querySelectorAll<HTMLButtonElement>('[data-reason]') ?? [];

type Send = (event: string, post: string, reason?: string) => void;

/** Shows the question, unless this browser has answered it before. Called only when storage can be read. */
export function showQuestion(): void {
  if (box && localStorage.getItem(answeredKey(post)) === null) box.hidden = false;
}

export function hideQuestion(): void {
  if (box) box.hidden = true;
}

export function onOpinion(listener: (opinion: Opinion, button: HTMLButtonElement) => void): void {
  for (const button of buttons) {
    button.addEventListener('click', () => listener(button.dataset.opinion as Opinion, button));
  }
}

/** Replaces what is showing, and moves the focus, because the button that had it is gone. */
function replace(old: HTMLElement, next: HTMLElement): void {
  old.hidden = true;
  next.hidden = false;
  next.focus();
}

/** Sends the answer. A reader who did not like the post is asked why, and may leave that open. */
export function deliver(opinion: Opinion, send: Send): void {
  send(opinion, post);
  try {
    localStorage.setItem(answeredKey(post), 'yes');
  } catch {
    // Storage is full: the question comes back on the next visit.
  }
  replace(box!.querySelector<HTMLElement>('.ask')!, opinion === 'post_like' ? thanks! : why!);
  for (const button of reasons) {
    button.addEventListener('click', () => {
      send('post_dislike_reason', post, button.innerText);
      replace(why!, thanks!);
    });
  }
}
