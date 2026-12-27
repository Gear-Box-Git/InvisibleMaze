import type { Game } from '../app/game';
import { dayName, dayOf, tally } from '../core/rules/daily';
import { retrace } from './retrace';

const SIZE = 1200;
const TOP = 132;
const BOTTOM = 168;
const STAR = new Path2D('M16 3.5l3.7 7.9 8.6 1.1-6.3 6 1.6 8.6L16 22.9l-7.6 4.2 1.6-8.6-6.3-6 8.6-1.1z');

/** The finished garden as a square picture: footprints over the real walls, with the date and the stars. */
export async function sharePicture(game: Game): Promise<Blob> {
  const { view, session, spec } = game;
  await Promise.all(['600 60px Fredoka', '700 30px "Nunito Sans"'].map((f) => document.fonts.load(f)));

  retrace(view.footprints, session.trail);
  const { root } = view.walker;
  const was = { visible: root.visible, scale: root.scale.x, position: root.position.clone(), turn: root.rotation.y };
  if (session.over) {
    // It has left, through the door or in fright. Bring it back to its last tile, looking at us.
    root.visible = true;
    root.scale.setScalar(1);
    root.position.set(session.cell.x + 0.5, 0, -(session.cell.y + 0.5));
    root.rotation.y = -0.35;
  }
  const garden = view.stage.photograph(SIZE, SIZE - TOP - BOTTOM);
  root.visible = was.visible;
  root.scale.setScalar(was.scale);
  root.position.copy(was.position);
  root.rotation.y = was.turn;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#0f5f59';
  c.fillRect(0, 0, SIZE, TOP);
  c.drawImage(garden, 0, TOP);
  c.fillStyle = '#fff1dc';
  c.fillRect(0, SIZE - BOTTOM, SIZE, BOTTOM);

  c.textBaseline = 'middle';
  c.fillStyle = '#fff';
  c.font = '600 64px Fredoka, sans-serif';
  c.fillText('Invisible Maze', 48, TOP / 2 + 3);
  c.textAlign = 'right';
  c.font = '600 36px Fredoka, sans-serif';
  c.fillText(dayName(dayOf(spec.id)!), SIZE - 48, TOP / 2 + 5);

  const r = session.result();
  const mid = SIZE - BOTTOM / 2;
  [r.stars.door, r.stars.noBump, r.stars.noLantern].forEach((on, i) => {
    c.save();
    c.translate(40 + i * 92, mid - 46);
    c.scale(2.9, 2.9);
    c.lineWidth = 2;
    c.lineJoin = 'round';
    c.strokeStyle = on ? '#d9930a' : '#c9b48f';
    c.fillStyle = '#ffc928';
    if (on) c.fill(STAR);
    c.stroke(STAR);
    c.restore();
  });
  c.fillStyle = '#3a1420';
  c.font = '700 34px "Nunito Sans", sans-serif';
  const words = tally(r);
  c.fillText(r.stars.door ? words[0]!.toUpperCase() + words.slice(1) : `Caught after ${words}`, SIZE - 48, mid + 2);

  return new Promise((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error('The browser could not make the picture'))), 'image/png'));
}
