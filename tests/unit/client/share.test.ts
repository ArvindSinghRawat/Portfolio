// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from 'vitest';
import { find } from '../../../src/client/dom';

const writeText = vi.fn();

beforeEach(async () => {
  writeText.mockReset();
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  document.body.innerHTML = `
    <button id="copy-link" data-link="https://a.example/" data-copied="Copied." data-failed="Copy this:"></button>
    <span id="copy-status"></span>`;
  vi.resetModules();
  await import('../../../src/client/share');
});

it('copies the link and says so', async () => {
  writeText.mockResolvedValue(undefined);
  find('#copy-link').click();
  await vi.waitFor(() => expect(find('#copy-status').textContent).toBe('Copied.'));
  expect(writeText).toHaveBeenCalledExactlyOnceWith('https://a.example/');
});

it('shows the link when the browser does not allow copying', async () => {
  writeText.mockRejectedValue(new Error('denied'));
  find('#copy-link').click();
  await vi.waitFor(() => expect(find('#copy-status').textContent).toBe('Copy this: https://a.example/'));
});
