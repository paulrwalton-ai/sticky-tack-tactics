import { expect, test } from "bun:test";

import { matchPhase, opponentName, points, scoreline, timeOn } from "./footy";

test("a goal is six points and a behind is one", () => {
  expect(points(8, 5)).toBe(53);
  expect(points(0, 0)).toBe(0);
  expect(scoreline(8, 5)).toBe("8.5");
});

test("match status maps to what the scoreboard says", () => {
  expect(matchPhase("in_progress")).toBe("live");
  expect(matchPhase("completed")).toBe("finished");
  expect(matchPhase("setup")).toBe("upcoming");
});

test("time on reads as minutes and seconds", () => {
  expect(timeOn(125)).toBe("2:05");
  expect(timeOn(0)).toBe("0:00");
});

test("an unnamed opponent still gets a line", () => {
  expect(opponentName("  ")).toBe("Opponent to be named");
  expect(opponentName("Lilydale")).toBe("Lilydale");
});
