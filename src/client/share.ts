/** Copies a post's link. The other ways to share are ordinary links, which need no script. */
import { find } from './dom';

const button = find<HTMLButtonElement>('#copy-link');
const status = find('#copy-status');

button.addEventListener('click', async () => {
  const { link, copied, failed } = button.dataset;
  try {
    await navigator.clipboard.writeText(link!);
    status.textContent = copied!;
  } catch {
    // The browser does not allow it, so show the link for the reader to copy.
    status.textContent = `${failed!} ${link!}`;
  }
});
