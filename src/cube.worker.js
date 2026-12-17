import { createRenderer } from './cubeSurface.js';

const render = createRenderer();
self.onmessage = ({ data }) => {
  const frame = render(data);
  self.postMessage(frame, [frame.pixels.buffer]);
};