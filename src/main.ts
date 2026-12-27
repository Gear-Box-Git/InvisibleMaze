import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/nunito-sans/latin-400.css';
import '@fontsource/nunito-sans/latin-700.css';
import './ui/style.css';
import { App } from './app/app';

const app = new App(document.querySelector<HTMLCanvasElement>('#stage')!, document.querySelector<HTMLElement>('#ui')!);
app.start();
// For the Android app's back button.
Object.assign(window, { atTitle: () => app.atTitle });

if (new URLSearchParams(location.search).has('test')) {
  // Test mode: no clock of its own. tools/ and tests step the game and draw when they want a picture.
  const step = (seconds: number) => {
    for (let t = seconds; t > 1e-9; t -= 1 / 60) app.update(Math.min(t, 1 / 60));
  };
  Object.assign(window, { maze: { app, step, draw: () => app.stage.render() } });
} else {
  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    // A tab that was hidden must not skip through the flash.
    const real = Math.max(0, (now - last) / 1000);
    last = now;
    app.stage.pace(real);
    app.update(Math.min(0.05, real));
    app.stage.render();
  };
  requestAnimationFrame(frame);
}
