import { describe, expect, it } from 'vitest';
import { artwork, ARTWORK_NAMES, frame, packet } from '../../../src/lib/iso/artwork';
import { FINISH } from '../../../src/lib/iso/palette';
import { svgFile } from '../svg';

describe('artwork', () => {
  it.each(ARTWORK_NAMES)('draws %s as approved', async (name) => {
    const { viewBox, body } = artwork(name);
    await expect(svgFile(viewBox, body)).toMatchFileSnapshot(`../drawings/${name}.svg`);
  });

  it('frames boxes and silos with padding', () => {
    expect(frame([{ kind: 'box', x: 0, y: 0, width: 2, height: 1 }], 0)).toBe('-1.73 -1 3.46 3');
    expect(frame([{ kind: 'box', x: 0, y: 0, z: 1, width: 2, depth: 4, height: 1 }], 0.5)).toBe('-3.96 -2.5 6.2 5');
    expect(frame([{ kind: 'silo', x: 0, y: 0, radius: 1, height: 2 }], 0)).toBe('-1.73 -3 3.46 4');
  });

  it('centres a packet on the origin', () => {
    expect(packet(FINISH.packet)).toBe(
      '<path d="M-0.866 0.5L0 1L0 0L-0.866 -0.5Z" fill="#2b45ff"/>' +
        '<path d="M0 1L0.866 0.5L0.866 -0.5L0 0Z" fill="#1525a6"/>' +
        '<path d="M0 -1L0.866 -0.5L0 0L-0.866 -0.5Z" fill="#8d9dff"/>',
    );
  });
});
