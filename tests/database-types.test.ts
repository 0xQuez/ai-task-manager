/**
 * The app's hand-written enums must match the generated database types. If the migration changes
 * and `npm run gen:types` is re-run, this stops compiling until the shared schema follows.
 */
import type { Database } from "../src/lib/database.types";
import type { Priority, Status } from "../supabase/functions/_shared/extraction";

type Equal<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Enums = Database["public"]["Enums"];

const priorityMatchesDb: Equal<Priority, Enums["task_priority"]> = true;
const statusMatchesDb: Equal<Status, Enums["task_status"]> = true;

it("task enums in the shared schema match the database enums", () => {
  expect([priorityMatchesDb, statusMatchesDb]).toEqual([true, true]);
});
