import Site from "../../lib/site";
import { catalog } from "../../lib/catalog";
import { scoped, transaction, hosted } from "../../lib/db";
export const dynamic = "force-dynamic";
export default async function Page() {
  let initial;
  try {
    initial = await transaction(async (db) => {
      await scoped(db, "");
      return catalog(db, null, !hosted);
    });
  } catch {
    /* The client retries through the API and offers recovery on failure. */
  }
  return <Site initial={initial} />;
}
