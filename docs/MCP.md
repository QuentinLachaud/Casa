# Casa MCP

Casa exposes an MCP endpoint at `/mcp` for authenticated household members. MCP is an adapter over the canonical Casa Tool Registry, not a second implementation of Casa logic.

## V1 exposed tools

The MCP surface is an explicit safe subset:

- `household.get`
- `household.search`
- `people.list`
- `people.create`
- `calendar.list`
- `calendar.get`
- `calendar.create`
- `calendar.update`

`calendar.delete` is intentionally not exposed in v1 because destructive remote writes require a stronger approval flow. `ui.navigate` is Casa-client-specific and is also not exposed.

## Security model

Every MCP call:

1. authenticates through the same Casa session boundary;
2. resolves the caller's household and role server-side;
3. executes with source=`mcp` and a new request ID;
4. passes through the same input/output schemas and service layer as Casa Brain;
5. writes a tool audit record.

MCP clients never supply a household ID as authority and never receive direct database access.

Future ChatGPT integration should connect to this endpoint rather than introducing ChatGPT-specific domain handlers.
