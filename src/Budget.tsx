import { Form, api } from "./ui";
type Money = { id: number; budget?: number; spent?: number };
export function Balance({ item }: { item: Money }) {
  if (!item.budget) return null;
  const remaining = item.budget - (item.spent ?? 0);
  return (
    <div className="funds">
      <div>
        <strong>₦{remaining.toLocaleString("en-NG")} left</strong>
        <span>of ₦{item.budget.toLocaleString("en-NG")}</span>
      </div>
      <progress
        aria-label="Budget remaining"
        max={item.budget}
        value={remaining}
      />
    </div>
  );
}
export function Spending({
  item,
  refresh,
}: {
  item: Money;
  refresh: () => Promise<void>;
}) {
  if (!item.budget) return null;
  return (
    <>
      <Balance item={item} />
      <details>
        <summary>Update spending</summary>
        <p>
          Enter the total spent so far. This updates the public balance without
          sending payments.
        </p>
        <Form
          key={item.spent}
          submit={async (v) => {
            await api("spending", {
              id: item.id,
              spent: Number(v.spent),
              previous: item.spent ?? 0,
            });
            await refresh();
          }}
        >
          <label>
            Total spent (₦)
            <input
              name="spent"
              type="number"
              min="0"
              max={item.budget}
              required
              defaultValue={item.spent ?? 0}
            />
          </label>
          <button>Save spending</button>
        </Form>
      </details>
    </>
  );
}
