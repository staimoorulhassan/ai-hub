# Design research

## Application structure

Decision — propose FastAPI in the existing Python repository. Router modules support the planned feature boundaries within one application. Implementation must pin and test a compatible dependency set. An existing QH application integration remains dependent on verified contracts. [FastAPI documentation](https://fastapi.tiangolo.com/tutorial/bigger-applications/)

## Reservation consistency

Decision — PostgreSQL with explicit row locks for budget and job transitions. Row locks block competing updates until transaction completion. Acquire all applicable budget rows in a consistent order and retry aborted transactions with the same idempotency identity. SQLite was considered for local simplicity, but the prototype should exercise the intended concurrent accounting behavior. [PostgreSQL documentation](https://www.postgresql.org/docs/17/explicit-locking.html)

## Durable execution

Decision — use a job table and durable dispatch attempts in the same database as reservations. A worker claims ready work, commits its dispatch intent and performs external I/O. Reconciliation resolves uncertain outcomes. An external broker can be evaluated if measured queue load warrants it.

## Prototype boundaries

Decision — fixture-backed identity and task adapters, deterministic providers and private local asset storage. Mock users receive distinct opaque sessions and exercise the same authorization services. Mock mode must be explicitly enabled and refuse non-local startup. Live identity requires its own verified adapter and administrative strong authentication.

## Interface

Decision — server-rendered templates for the first studio with asynchronous polling for job state. A separate frontend framework remains an option if validated editing requirements exceed this interface.

## Outstanding evidence

Repository inspection found Python >=3.11 and no declared dependencies. No implementation, provider subscription, existing QH service, hosting arrangement or ratified constitution was verified. Technical choices above are proposed plan decisions. Live-provider selection and operational policy require the evidence listed in plan.md.
