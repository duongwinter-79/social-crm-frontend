import { expect, it } from "vitest";
import { errorStatus, requestIds } from "./request-ids";

it("sends the same content again under the same id until it is done", () => {
  let count = 0;
  const ids = requestIds(() => String(++count));
  expect(ids.idFor({ amount: 5 })).toBe("1");
  expect(ids.idFor({ amount: 5 })).toBe("1");
  expect(ids.idFor({ amount: 6 })).toBe("2");
  ids.done();
  // The same amount received a second time is another receipt.
  expect(ids.idFor({ amount: 6 })).toBe("3");
});

it("reads the status of a refused request, and none when there was no answer", () => {
  expect(errorStatus({ response: { status: 409 } })).toBe(409);
  expect(errorStatus(new Error("Network Error"))).toBeUndefined();
  expect(errorStatus(null)).toBeUndefined();
});
