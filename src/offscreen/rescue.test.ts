import { expect, test } from "vite-plus/test";

import { BUTTONS, type Button } from "../pad/buttons.ts";
import { type PadState } from "../pad/reader.ts";
import { Rescue } from "./rescue.ts";

function pad(...held: Button[]): PadState {
  return {
    id: "Xbox 360 Controller (XInput STANDARD GAMEPAD)",
    index: 0,
    connected: true,
    axes: [0, 0, 0, 0],
    buttons: BUTTONS.map((button) => {
      const pressed = held.includes(button);
      return { pressed, touched: pressed, value: pressed ? 1 : 0 };
    }),
  };
}

test("on browser pages B goes back, and closes the tab only when held", () => {
  const actions: string[] = [];
  const rescue = new Rescue(({ type }) => actions.push(type), 0);
  const holdFor = (from: number, ms: number): void => {
    for (let now = from; now < from + ms; now += 40) {
      rescue.read([pad("b")], now);
    }
    rescue.read([pad()], from + ms);
  };
  rescue.read([pad()], 1000);
  holdFor(1040, 80);
  expect(actions).toEqual(["go-back"]);
  holdFor(2000, 1500);
  expect(actions).toEqual(["go-back", "close"]);
});
