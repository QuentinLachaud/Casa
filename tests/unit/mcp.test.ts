import { describe, expect, it } from 'vitest';
import { mcpToolNames } from '../../worker/mcp/server';
import { mcpTools } from '../../worker/tools/registry';

describe('MCP adapter', () => {
  it('derives its safe external surface from the canonical Casa Tool Registry', () => {
    expect(mcpToolNames).toEqual(mcpTools.map((tool) => tool.name));
    expect(mcpToolNames).toContain('household.search');
    expect(mcpToolNames).not.toContain('calendar.delete');
    expect(mcpToolNames).not.toContain('ui.navigate');
  });
});
