// Background thread that carves one figure at a time.
import { JOBS } from './sculpt.js';

onmessage = ({ data: { name, q } }) => {
  const shapes = JOBS[name](q);
  postMessage({ name, shapes }, Object.values(shapes).flatMap(g => Object.values(g).map(a => a.buffer)));
};
postMessage({ ready: true });
