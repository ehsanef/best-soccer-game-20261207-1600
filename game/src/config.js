// Every tuning number and colour for Sunset Strikers in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };
export const PITCH = { x: 60, y: 90, width: 1160, height: 540 };
export const GOAL = { width: 26, height: 170, depth: 18 };
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;
export const PLAYER = { radius: 15, speed: 235, sprint: 330, accel: 1900, dribble: 0.92 };
export const BALL = { radius: 9, friction: 0.985, maxSpeed: 980, shootSpeed: 760, passSpeed: 520 };
export const TEAM_HOME = {
  name: 'Ember Reds', short: 'EMB', colour: '#e8483f', trim: '#ffd166',
  kit: '#e8483f', keeper: '#f2c94c',
};
export const TEAM_AWAY = {
  name: 'Azure Blues', short: 'AZU', colour: '#2f7fe0', trim: '#7dd3fc',
  kit: '#2f7fe0', keeper: '#7ee081',
};
export const PALETTE = {
  grassA: '#3d9e4d', grassB: '#379147', line: '#eef7ee', backdrop: '#101820',
  panel: '#14202b', text: '#f4f7f2', muted: '#a8b8a6', gold: '#ffd166',
  shadow: 'rgba(0,0,0,0.25)',
};
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'sunset-strikers.best';
