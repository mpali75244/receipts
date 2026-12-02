# API_CONFIRMED.md

Verified against the official GenLayer docs on 2 Dec 2026. Each fact has its source URL. Items the docs do not prove are marked UNVERIFIED; do not rely on them until checked.

## 1. Contract header (exact line)

```py
# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }
```

- First line of the file; the hash pins the Python runtime.
- Source: https://docs.genlayer.com/developers/intelligent-contracts/first-contract
- Do not use `py-genlayer:test`; the current docs do not use it (UNVERIFIED that it still resolves).
- UNVERIFIED: whether Studio injects a newer hash today; if so, use it and update this file.

## 2. Contract shape

```py
from genlayer import *

class Receipts(gl.Contract):
    name: str

    def __init__(self, name: str):
        self.name = name

    @gl.public.view
    def run(self) -> str:
        return f"Hello, {self.name}"

    @gl.public.write
    def set_name(self, name: str):
        self.name = name
```

- Persistent fields are class-level annotations. Use `DynArray[T]` / `TreeMap[K, V]`; no `int` (use `i32`, `u256`, `bigint`).
- Source: https://docs.genlayer.com/developers/intelligent-contracts/first-contract

## 3. Nondeterministic block: gl.vm.run_nondet_unsafe

```py
result = gl.vm.run_nondet_unsafe(leader_fn, validator_fn)
```

- `leader_fn()` takes no required args and returns a value.
- `validator_fn(leader_result) -> bool`: True accepts. `leader_result` is a `gl.vm.Result`: `gl.vm.Return` (value in `.calldata`), `gl.vm.UserError`, or `gl.vm.VMError`. Check the type first.
- The leader result is returned only when enough validators accept; a validator exception counts as reject.
- `gl.eq_principle.strict_eq(fn)` needs byte-identical results; never use it on raw LLM text.
- Sources: https://docs.genlayer.com/developers/intelligent-contracts/features/non-determinism , https://docs.genlayer.com/developers/intelligent-contracts/equivalence-principle
- UNVERIFIED: exact typed signature/keyword names beyond the positional call above.

```py
import json
from genlayer import *

class Verdict(gl.Contract):
    last: str

    @gl.public.write
    def check(self, url: str, criterion: str) -> str:
        def leader_fn():
            page = gl.nondet.web.render(url, mode="text")
            prompt = (
                "Decide HIT, MISS or UNCLEAR.\n"
                f"Criterion: {criterion}\nPage: {page[:12000]}\n"
                'Return JSON only: {"verdict": "HIT|MISS|UNCLEAR", "reason": "one sentence"}'
            )
            try:
                data = json.loads(gl.nondet.exec_prompt(prompt))
            except Exception:
                return {"verdict": "UNCLEAR", "reason": "unparseable LLM output"}
            v = str(data.get("verdict", "UNCLEAR")).upper()
            if v not in ("HIT", "MISS", "UNCLEAR"):
                v = "UNCLEAR"
            return {"verdict": v, "reason": str(data.get("reason", ""))[:200]}

        def validator_fn(leader_result) -> bool:
            if not isinstance(leader_result, gl.vm.Return):
                return False
            return leader_fn()["verdict"] == leader_result.calldata["verdict"]

        result = gl.vm.run_nondet_unsafe(leader_fn, validator_fn)
        self.last = result["verdict"]
        return self.last
```

## 4. Fetching a web page in a contract

- `gl.nondet.web.get(url)` -> response `.body` (bytes): `resp.body.decode("utf-8")`.
- `gl.nondet.web.render(url, mode="text")` -> readable text; `mode="html"` -> body HTML; `mode="screenshot"` -> image. Optional `wait_after_loaded="5s"` for dynamic pages.
- Only inside a nondeterministic block; in plain code they throw.
- Sources: https://docs.genlayer.com/developers/intelligent-contracts/features/web-access , https://docs.genlayer.com/developers/intelligent-contracts/examples/fetch-web-content
- UNVERIFIED: timeout/header/retry options; the docs do not show them.

## 5. On-chain time

- `datetime.now(timezone.utc)` and `time.time()` are wired to the transaction datetime; identical on every validator.
- ISO string: `gl.message_raw['datetime']`. Use this for deadline checks, never the host clock.
- Caller address: `gl.message.sender_address` (typed `Address`); original submitter `gl.message.origin_address`.
- Not exposed: block number, gas price, nonce.
- Source: https://docs.genlayer.com/developers/intelligent-contracts/features/transaction-context

## 6. genlayer-js clients

```ts
import { createClient, isSuccessful } from 'genlayer-js';
import { studionet } from 'genlayer-js/chains';

// read: no wallet
const readClient = createClient({ chain: studionet });
const out = await readClient.readContract({
  address: contractAddress, functionName: 'get_claim', args: [claimId],
});

// write: browser wallet
const writeClient = createClient({
  chain: studionet, account: walletAddress, provider: window.ethereum,
});
await writeClient.connect('studionet');
const txId = await writeClient.writeContract({
  address: contractAddress, functionName: 'submit_claim',
  args: [text, criterion, sourceUrl, deadline],
});
```

- Sources: https://docs.genlayer.com/developers/decentralized-applications/reading-data , https://docs.genlayer.com/developers/decentralized-applications/writing-data
- Networks: Studionet RPC `https://studio.genlayer.com/api`, chain 61999; Localnet `http://localhost:4000/api`, chain 61127; Clarke/Bradbury chain RPC `https://rpc.testnet-chain.genlayer.com`, chain 4221, preset `testnetClarke`. Source: https://docs.genlayer.com/developers/networks
- Clarke's GenLayer node RPC is **not published yet**; Bradbury's comes from its release announcement. Choose the deploy target before writing `config.js`.
- On a fee-charging deployment, estimate with `estimateTransactionFeesForWrite(write)` and pass `fees: { distribution, feeValue }`.
- UNVERIFIED: whether Studionet charges write fees; the full chain-preset list of the installed genlayer-js (check `node_modules/genlayer-js`).

## 7. Checking txExecutionResultName

```ts
const tx = await client.waitForFinalization({ hash: txId });
if (!isSuccessful(tx)) console.error(tx.statusName, tx.txExecutionResultName);
// or: (await client.getTransaction({ hash: txId })).txExecutionResultName
```

- Values: `FINISHED_WITH_RETURN`, `FINISHED_WITH_ERROR`, ... A finalized status alone does not prove success.
- Sources: https://docs.genlayer.com/developers/decentralized-applications/querying-a-transaction , https://docs.genlayer.com/developers/decentralized-applications/writing-data

## 8. Test tooling

- Package: `genlayer-test` (pytest based). `pip install genlayer-test`; Python 3.12+.
- Direct mode: fixtures `direct_vm`, `direct_deploy`; mocks `direct_vm.mock_web(...)`, `direct_vm.mock_llm(...)`; run `pytest tests/ -v`.
- Studio mode: `gltest tests/ -v`, `gltest --network studionet`.
- Linter: `genvm-lint check`.
- Sources: https://docs.genlayer.com/developers/intelligent-contracts/testing , https://docs.genlayer.com/developers/intelligent-contracts/features/non-determinism
- UNVERIFIED: exact pytest plugin setup file and the package version to pin.
