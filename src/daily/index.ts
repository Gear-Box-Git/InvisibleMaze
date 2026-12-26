import type { App } from '../app/app';
import { dailyGarden, dayKey } from '../core/rules/daily';
import { dailyLog } from './log';
import { showDailyIntro, showDailyResult } from './screens';

/** The daily maze: one garden per date, the same for everyone, with one attempt. */
export function openDaily(app: App): void {
  // Straight from a link there is nothing behind the panel yet.
  if (!app.game) app.title();
  const day = dayKey(new Date());
  if (dailyLog.ended(day)) lookBack(app, day);
  else app.show(showDailyIntro(app, day, () => play(app, day)));
}

function play(app: App, day: string): void {
  // Finished in another tab meanwhile.
  if (dailyLog.ended(day)) return lookBack(app, day);
  app.playOwn(dailyGarden(day), { finished: (r) => finish(app, day, r), canRestart: false });
}

/** The finished garden again, its weather cleared up, with the walls and prints as they ended. */
function lookBack(app: App, day: string): void {
  app.playOwn({ ...dailyGarden(day), rain: false, moth: false }, { finished: (r) => finish(app, day, r), canRestart: false });
}

function finish(app: App, day: string, result: Parameters<typeof showDailyResult>[2]): void {
  app.makeRoom();
  app.show(showDailyResult(app, day, result));
}
