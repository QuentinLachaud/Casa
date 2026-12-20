import { z } from 'zod';
import { householdSearchTypes, type HouseholdRole, type ToolExecutionContext } from '../domain';
import { householdSearchSchema } from '../services/searchService';
import { attentionOutputSchema, buildHouseholdAttention } from '../services/attention';
import {
  calendarCreateSchema,
  calendarDeleteSchema,
  calendarGetSchema,
  calendarListSchema,
  calendarUpdateSchema,
  personCreateSchema,
  rotaCreateSchema,
  rotaDeleteSchema,
  rotaGetSchema,
  rotaListSchema,
  rotaUpdateSchema
} from '../services/schemas';
import type { AuditService } from '../services/auditService';
import type { CalendarService } from '../services/calendarService';
import type { ConversationService } from '../services/conversationService';
import type { HouseholdService } from '../services/householdService';
import { homeUpdateSchema, type HomeRegistryService } from '../services/homeRegistryService';
import type { PeopleService } from '../services/peopleService';
import type { RotaService } from '../services/rotaService';
import type { SearchService } from '../services/searchService';

export type ToolRisk = 'read' | 'reversible-write' | 'destructive' | 'ui';
export type ConfirmationPolicy = 'never' | 'when-ambiguous' | 'always';
export type ToolSurface = 'domain' | 'ui';
export type McpExposure = 'enabled' | 'disabled';

export interface ToolServices {
  household: HouseholdService;
  people: PeopleService;
  calendar: CalendarService;
  rota: RotaService;
  home: HomeRegistryService;
  search: SearchService;
  conversation?: ConversationService;
  audit?: AuditService;
}

export interface CasaTool<I = unknown, O = unknown> {
  name: string;
  description: string;
  inputSchema: z.ZodType<I>;
  outputSchema: z.ZodType<O>;
  risk: ToolRisk;
  confirmation: ConfirmationPolicy;
  surface: ToolSurface;
  mcpExposure: McpExposure;
  roles: readonly HouseholdRole[];
  allowedSources: readonly ToolExecutionContext['source'][];
  execute: (input: I, context: ToolExecutionContext, services: ToolServices) => Promise<O>;
}

const personOutput = z.object({
  id: z.string(),
  displayName: z.string(),
  color: z.string(),
  linkedUserId: z.string().nullable()
});

const eventOutput = z.object({
  id: z.string(),
  title: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  allDay: z.boolean(),
  note: z.string().nullable(),
  people: z.array(personOutput)
});

const rotaOutput = z.object({
  id: z.string(),
  title: z.string(),
  startMinute: z.number().int(),
  durationMinutes: z.number().int(),
  color: z.string(),
  weekdays: z.array(z.number().int()),
  people: z.array(personOutput),
  createdAt: z.string(),
  updatedAt: z.string()
});

const searchInput = householdSearchSchema;

const searchOutput = z.array(
  z.object({
    type: z.enum(householdSearchTypes),
    id: z.string(),
    title: z.string(),
    subtitle: z.string().nullable(),
    score: z.number()
  })
);

const navigateInput = z.object({
  target: z.enum(['home', 'calendar', 'rota', 'property', 'services', 'documents', 'household']),
  eventId: z.string().uuid().optional(),
  personId: z.string().uuid().optional()
});

const navigateOutput = z.object({
  effect: z.object({
    type: z.literal('navigate'),
    target: z.enum(['home', 'calendar', 'rota', 'property', 'services', 'documents', 'household']),
    eventId: z.string().uuid().optional(),
    personId: z.string().uuid().optional()
  })
});

function defineTool<I, O>(tool: CasaTool<I, O>): CasaTool {
  return tool as CasaTool;
}

const memberRoles = ['owner', 'adult'] as const;
const domainSources = ['assistant', 'mcp'] as const;

const tools: CasaTool[] = [
  defineTool({
    name: 'household.get',
    description: 'Get the current authorized household.',
    inputSchema: z.object({}),
    outputSchema: z.object({
      id: z.string(),
      name: z.string(),
      timezone: z.string(),
      locale: z.string()
    }),
    risk: 'read',
    confirmation: 'never',
    surface: 'domain',
    mcpExposure: 'enabled',
    roles: memberRoles,
    allowedSources: domainSources,
    execute: async (_input, context, services) => services.household.get(context)
  }),
  defineTool({
    name: 'household.search',
    description:
      'Search authorized household details, people, calendar events, rota, property, services and document metadata by names, labels and tags. Read the matching source for full details.',
    inputSchema: searchInput,
    outputSchema: searchOutput,
    risk: 'read',
    confirmation: 'never',
    surface: 'domain',
    mcpExposure: 'enabled',
    roles: memberRoles,
    allowedSources: domainSources,
    execute: async (input, context, services) => services.search.search(context, input)
  }),

  defineTool({
    name: 'home.get',
    description:
      'Read structured home, council tax, mortgage, insurance, service and document information.',
    inputSchema: z.object({}),
    outputSchema: z.unknown(),
    risk: 'read',
    confirmation: 'never',
    surface: 'domain',
    mcpExposure: 'enabled',
    roles: memberRoles,
    allowedSources: domainSources,
    execute: async (_input, context, services) => services.home.get(context)
  }),
  defineTool({
    name: 'home.attention',
    description:
      'List recorded overdue and next-30-day mortgage, insurance, service renewals and document expiries, in household local dates. A read-only summary; never assume a renewal is completed.',
    inputSchema: z.object({ limit: z.number().int().min(1).max(30).optional() }).strict(),
    outputSchema: attentionOutputSchema,
    risk: 'read',
    confirmation: 'never',
    surface: 'domain',
    mcpExposure: 'disabled',
    roles: memberRoles,
    allowedSources: ['assistant'],
    execute: async (input, context, services) =>
      buildHouseholdAttention(
        await services.home.get(context),
        context.timezone,
        new Date(),
        input.limit ?? 20
      )
  }),
  defineTool({
    name: 'home.update',
    description: 'Update structured home, council tax, mortgage or home-insurance information.',
    inputSchema: homeUpdateSchema,
    outputSchema: z.unknown(),
    risk: 'reversible-write',
    confirmation: 'when-ambiguous',
    surface: 'domain',
    mcpExposure: 'enabled',
    roles: memberRoles,
    allowedSources: domainSources,
    execute: async (input, context, services) => services.home.updateHome(context, input)
  }),
  defineTool({
    name: 'people.list',
    description: 'List people in the current household, including people without login accounts.',
    inputSchema: z.object({}),
    outputSchema: z.array(personOutput),
    risk: 'read',
    confirmation: 'never',
    surface: 'domain',
    mcpExposure: 'enabled',
    roles: memberRoles,
    allowedSources: domainSources,
    execute: async (_input, context, services) => services.people.list(context)
  }),
  defineTool({
    name: 'people.create',
    description: 'Create a household person without requiring a user account.',
    inputSchema: personCreateSchema,
    outputSchema: personOutput,
    risk: 'reversible-write',
    confirmation: 'when-ambiguous',
    surface: 'domain',
    mcpExposure: 'enabled',
    roles: memberRoles,
    allowedSources: domainSources,
    execute: async (input, context, services) => services.people.create(context, input)
  }),
  defineTool({
    name: 'calendar.list',
    description: 'List household calendar events that start in a UTC date-time range.',
    inputSchema: calendarListSchema,
    outputSchema: z.array(eventOutput),
    risk: 'read',
    confirmation: 'never',
    surface: 'domain',
    mcpExposure: 'enabled',
    roles: memberRoles,
    allowedSources: domainSources,
    execute: async (input, context, services) => services.calendar.list(context, input)
  }),
  defineTool({
    name: 'calendar.get',
    description: 'Get one household calendar event by ID.',
    inputSchema: calendarGetSchema,
    outputSchema: eventOutput,
    risk: 'read',
    confirmation: 'never',
    surface: 'domain',
    mcpExposure: 'enabled',
    roles: memberRoles,
    allowedSources: domainSources,
    execute: async (input, context, services) => services.calendar.get(context, input)
  }),
  defineTool({
    name: 'calendar.create',
    description: 'Create a household calendar event and optionally tag household people.',
    inputSchema: calendarCreateSchema,
    outputSchema: eventOutput,
    risk: 'reversible-write',
    confirmation: 'when-ambiguous',
    surface: 'domain',
    mcpExposure: 'enabled',
    roles: memberRoles,
    allowedSources: domainSources,
    execute: async (input, context, services) => services.calendar.create(context, input)
  }),
  defineTool({
    name: 'calendar.update',
    description: 'Update an existing household calendar event by ID.',
    inputSchema: calendarUpdateSchema,
    outputSchema: eventOutput,
    risk: 'reversible-write',
    confirmation: 'when-ambiguous',
    surface: 'domain',
    mcpExposure: 'enabled',
    roles: memberRoles,
    allowedSources: domainSources,
    execute: async (input, context, services) => services.calendar.update(context, input)
  }),
  defineTool({
    name: 'calendar.delete',
    description: 'Delete one household calendar event by ID.',
    inputSchema: calendarDeleteSchema,
    outputSchema: eventOutput,
    risk: 'destructive',
    confirmation: 'always',
    surface: 'domain',
    mcpExposure: 'disabled',
    roles: memberRoles,
    allowedSources: ['assistant'],
    execute: async (input, context, services) => services.calendar.delete(context, input)
  }),
  defineTool({
    name: 'rota.list',
    description: 'List recurring weekly household rota responsibilities.',
    inputSchema: rotaListSchema,
    outputSchema: z.array(rotaOutput),
    risk: 'read',
    confirmation: 'never',
    surface: 'domain',
    mcpExposure: 'enabled',
    roles: memberRoles,
    allowedSources: domainSources,
    execute: async (input, context, services) => services.rota.list(context, input)
  }),
  defineTool({
    name: 'rota.get',
    description: 'Get one recurring household rota responsibility by ID.',
    inputSchema: rotaGetSchema,
    outputSchema: rotaOutput,
    risk: 'read',
    confirmation: 'never',
    surface: 'domain',
    mcpExposure: 'enabled',
    roles: memberRoles,
    allowedSources: domainSources,
    execute: async (input, context, services) => services.rota.get(context, input)
  }),
  defineTool({
    name: 'rota.create',
    description:
      'Create one recurring weekly household responsibility with weekdays, time, duration and assignees.',
    inputSchema: rotaCreateSchema,
    outputSchema: rotaOutput,
    risk: 'reversible-write',
    confirmation: 'when-ambiguous',
    surface: 'domain',
    mcpExposure: 'enabled',
    roles: memberRoles,
    allowedSources: domainSources,
    execute: async (input, context, services) => services.rota.create(context, input)
  }),
  defineTool({
    name: 'rota.update',
    description: 'Update an existing recurring household rota responsibility.',
    inputSchema: rotaUpdateSchema,
    outputSchema: rotaOutput,
    risk: 'reversible-write',
    confirmation: 'when-ambiguous',
    surface: 'domain',
    mcpExposure: 'enabled',
    roles: memberRoles,
    allowedSources: domainSources,
    execute: async (input, context, services) => services.rota.update(context, input)
  }),
  defineTool({
    name: 'rota.delete',
    description: 'Delete one recurring household rota responsibility.',
    inputSchema: rotaDeleteSchema,
    outputSchema: rotaOutput,
    risk: 'destructive',
    confirmation: 'always',
    surface: 'domain',
    mcpExposure: 'disabled',
    roles: memberRoles,
    allowedSources: ['assistant'],
    execute: async (input, context, services) => services.rota.delete(context, input)
  }),
  defineTool({
    name: 'ui.navigate',
    description:
      'Navigate the Casa interface to Home, Calendar, Rota, Property, Services, Documents or Household, optionally opening a known event or person.',
    inputSchema: navigateInput,
    outputSchema: navigateOutput,
    risk: 'ui',
    confirmation: 'never',
    surface: 'ui',
    mcpExposure: 'disabled',
    roles: memberRoles,
    allowedSources: ['assistant'],
    execute: async (input) => ({ effect: { type: 'navigate' as const, ...input } })
  })
];

export const casaTools: readonly CasaTool[] = tools;
export const assistantTools = casaTools.filter((tool) => tool.allowedSources.includes('assistant'));
export const mcpTools = casaTools.filter(
  (tool) => tool.mcpExposure === 'enabled' && tool.allowedSources.includes('mcp')
);

const registry = new Map(casaTools.map((tool) => [tool.name, tool]));

export function getCasaTool(name: string): CasaTool | undefined {
  return registry.get(name);
}

export function casaToolNames(): string[] {
  return casaTools.map((tool) => tool.name);
}

export async function executeCasaTool(
  name: string,
  rawInput: unknown,
  context: ToolExecutionContext,
  services: ToolServices
): Promise<unknown> {
  const tool = getCasaTool(name);
  if (!tool) throw new Error(`Unknown Casa tool: ${name}`);
  if (!tool.roles.includes(context.role))
    throw new Error(`Casa tool is not permitted for role: ${context.role}`);
  if (!tool.allowedSources.includes(context.source))
    throw new Error(`Casa tool is not available from source: ${context.source}`);
  if (context.source === 'mcp' && tool.mcpExposure !== 'enabled')
    throw new Error('Casa tool is not exposed over MCP');

  const input = tool.inputSchema.parse(rawInput);
  const started = Date.now();
  try {
    const output = await tool.execute(input, context, services);
    const validated = tool.outputSchema.parse(output);
    await services.audit?.record(context, tool.name, 'success', Date.now() - started);
    return validated;
  } catch (error) {
    await services.audit?.record(
      context,
      tool.name,
      'error',
      Date.now() - started,
      error instanceof Error ? error.name : 'UnknownError'
    );
    throw error;
  }
}
