// Real browser touch events preserve independent finger IDs. The same
// actions exercise the developer tools and the production release.
import assert from 'node:assert/strict';
export async function touchDriver(page) {
  const cdp = await page.context().newCDPSession(page);
  const fingers = new Map();
  const send = type =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: Array.from(fingers, ([id, p]) => ({
        id,
        x: p.x,
        y: p.y,
        force: 1,
        radiusX: 4,
        radiusY: 4,
      })),
    });
  const down = async (id, p) => {
    fingers.set(id, p);
    await send('touchStart');
  };
  const move = async (id, p) => {
    fingers.set(id, p);
    await send('touchMove');
  };
  const up = async id => {
    const { x, y } = fingers.get(id);
    fingers.delete(id);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ id, x, y }] });
  };
  const center = async q => {
    const b = await page.locator(q).boundingBox();
    assert.ok(b, 'Missing ' + q);
    return { x: b.x + 0.5 * b.width, y: b.y + 0.5 * b.height, w: b.width };
  };
  const act = key =>
    page
      .locator('[data-act="' + key + '"]:visible')
      .first()
      .tap();
  return { down, move, up, center, act };
}
