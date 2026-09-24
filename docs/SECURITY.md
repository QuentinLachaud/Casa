# Security model

Casa is intended for sensitive household information. Authorization therefore sits below the LLM at the capability boundary.

## Trust boundaries

- The model is an intent/planning component, not an authority.
- Household identity and role are resolved from the authenticated server session.
- Tools receive a server-created `ToolExecutionContext` containing user, household, role, source and request ID.
- Domain services and repositories remain household-scoped.
- Tool inputs and outputs are schema validated.
- UI navigation is a typed effect and cannot execute arbitrary JavaScript or URLs.

## Tool policy

Each registry entry declares allowed roles and sources plus risk, confirmation and MCP exposure metadata. In Brain v1:

- read tools do not require confirmation;
- reversible writes may execute when the instruction is sufficiently specified;
- destructive calendar deletion always requires a signed, short-lived in-app confirmation token;
- destructive deletion is not exposed over MCP;
- Casa-specific UI tools are not exposed over MCP.

A model asking for an unknown, source-forbidden or role-forbidden tool is rejected before its handler can execute.

## Audit and conversation data

Casa stores recent user/assistant turns to support conversational continuity. Tool execution is separately audited with source, tool name, request correlation ID, result status and duration. Audit records intentionally avoid storing full tool arguments or results in v1 to reduce sensitive-data duplication.

## Future sensitive domains

Passwords, wills, recovery codes and other high-impact secrets should not be added to ordinary Casa domain tables without a separate encrypted-secret design. Brain v1 does not weaken that boundary.
