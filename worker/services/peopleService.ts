import type { PersonDto, RequestContext } from '../domain';
import type { CasaRepository } from '../repositories/casaRepository';
import { personCreateSchema } from './schemas';
import { CasaError } from '../errors';

function toDto(person: {
  id: string;
  displayName: string;
  color: string;
  linkedUserId: string | null;
}): PersonDto {
  return {
    id: person.id,
    displayName: person.displayName,
    color: person.color,
    linkedUserId: person.linkedUserId
  };
}

export class PeopleService {
  constructor(private readonly repository: CasaRepository) {}

  async list(context: RequestContext) {
    return (await this.repository.listPeople(context.householdId)).map(toDto);
  }

  async create(context: RequestContext, raw: unknown) {
    const input = personCreateSchema.parse(raw);
    const person = await this.repository.createPerson({
      id: crypto.randomUUID(),
      householdId: context.householdId,
      displayName: input.displayName,
      color: input.color,
      now: new Date()
    });
    if (!person) throw new CasaError('invalid', 'Could not create person.');
    return toDto(person);
  }

  async assertPeopleBelongToHousehold(context: RequestContext, personIds: string[]) {
    const unique = [...new Set(personIds)];
    for (const id of unique) {
      const person = await this.repository.personById(context.householdId, id);
      if (!person) throw new CasaError('invalid', 'One or more selected people are unavailable.');
    }
    return unique;
  }
}
