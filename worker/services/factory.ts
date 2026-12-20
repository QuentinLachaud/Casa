import type { Env } from '../env';
import { createDb } from '../db';
import { createEmailProvider } from '../email/provider';
import { CasaRepository } from '../repositories/casaRepository';
import { AuditService } from './auditService';
import { CalendarService } from './calendarService';
import { ConversationService } from './conversationService';
import { HouseholdService } from './householdService';
import { HomeRegistryService } from './homeRegistryService';
import { GoogleCalendarService } from './googleCalendarService';
import { InviteService } from './inviteService';
import { PeopleService } from './peopleService';
import { RotaService } from './rotaService';
import { SearchService } from './searchService';
import { PlannerService } from './planner';
import { DocumentVaultService } from './documentVault';

export function createServices(env: Env) {
  const repository = new CasaRepository(createDb(env));
  const household = new HouseholdService(repository);
  const people = new PeopleService(repository);
  const googleCalendar = new GoogleCalendarService(env);
  const home = new HomeRegistryService(env);
  const rota = new RotaService(repository);
  const planner = new PlannerService(env.DB, people, rota);
  return {
    repository,
    household,
    people,
    home,
    googleCalendar,
    calendar: new CalendarService(repository),
    rota,
    planner,
    documentVault: new DocumentVaultService(env.DB),
    search: new SearchService(repository, household, people, home, rota, planner),
    conversation: new ConversationService(repository),
    audit: new AuditService(repository),
    invites: new InviteService(
      repository,
      createEmailProvider(env),
      env.APP_ORIGIN ?? env.BETTER_AUTH_URL ?? 'http://localhost:5173'
    )
  };
}
