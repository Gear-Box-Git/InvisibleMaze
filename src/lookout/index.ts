import type { Mode } from '../app/modes';
import { readCode } from '../core/rules/lookout';
import { joining, lobby } from './lobby';
import './lookout.css';

/** Two players: one looks, one walks. */
export const lookoutMode: Mode = {
  id: 'lookout',
  label: 'Play with a friend',
  open: (app) => lobby(app),
  openFromUrl(app, params) {
    if (!params.has('lookout')) return false;
    const code = readCode(params.get('lookout')!);
    app.title();
    if (code) joining(app, code);
    else lobby(app);
    return true;
  },
};
