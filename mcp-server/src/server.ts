import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';
import { GymApi, GymProgressError } from './gym-api.js';

const id = z.guid();
const emptyInput = z.strictObject({});
const exercise = z.object({ id, name: z.string() });
const programExercise = z.strictObject({
  exercise_id: id.describe('ID vaje iz orodja list_exercises.'),
  target_sets: z.number().int().min(1).max(100),
  target_reps: z.number().int().min(1).max(1000),
});
const createProgram = z.strictObject({
  name: z.string().trim().min(1).max(100),
  description: z.string().max(2000).optional(),
  exercises: z.array(programExercise).min(1).max(100).describe('Vaje v načrtovanem vrstnem redu.'),
});
const program = z.object({
  id,
  name: z.string(),
  description: z.string(),
  program_exercises: z.array(
    programExercise
      .extend({
        position: z.number().int().positive(),
      })
      .strip(),
  ),
});
const catalog = z.array(exercise);
const programs = z.array(program);
const programResource = 'gymprogress://model/program';

let api: GymApi | undefined;

async function toolResult(run: (api: GymApi) => Promise<Record<string, unknown>>) {
  try {
    api ??= new GymApi(process.env);
    const data = await run(api);
    return {
      structuredContent: data,
      content: [{ type: 'text' as const, text: JSON.stringify(data) }],
    };
  } catch (error) {
    return {
      isError: true as const,
      content: [
        {
          type: 'text' as const,
          text:
            error instanceof GymProgressError
              ? error.message
              : 'Dejanja GymProgress ni bilo mogoče dokončati.',
        },
      ],
    };
  }
}

const server = new McpServer({ name: 'gymprogress', version: '1.0.0' });

server.registerTool(
  'list_exercises',
  {
    description: 'Prebere katalog vaj GymProgress. Vrne imena in ID-je za sestavljanje programa.',
    inputSchema: emptyInput,
    annotations: { readOnlyHint: true },
  },
  () =>
    toolResult(async (client) => ({
      exercises: await client.request('/exercises', catalog),
    })),
);

server.registerTool(
  'create_program',
  {
    description:
      'Ustvari nov program v računu agenta in vrne njegov ID. ID-je vaj pridobite z list_exercises.',
    inputSchema: createProgram,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
  },
  (input) => toolResult(async (client) => ({ id: await client.request('/programs', id, input) })),
);

server.registerTool(
  'list_programs',
  {
    description: 'Prebere programe, ki jih račun agenta lahko vidi, z ID-ji, imeni in vajami.',
    inputSchema: emptyInput,
    annotations: { readOnlyHint: true },
  },
  () =>
    toolResult(async (client) => ({
      programs: await client.request('/programs', programs),
    })),
);

server.registerResource(
  'program-model',
  programResource,
  { title: 'Podatkovni model programa GymProgress', mimeType: 'text/plain' },
  () => ({
    contents: [
      {
        uri: programResource,
        mimeType: 'text/plain',
        text: [
          'Program ima ID, ime in neobvezen opis. Nov program pripada računu, ki ga ustvari.',
          'Program vsebuje seznam vaj. exercise_id je ID vaje iz kataloga list_exercises, ne ID programa.',
          'Vsaka postavka določa target_sets in target_reps. Vrstni red v vhodnem seznamu določa position, ki se začne z 1.',
          'list_programs program vrne pod njegovim ID-jem, postavke pod program_exercises pa imajo shranjeni position.',
        ].join('\n'),
      },
    ],
  }),
);

await server.connect(new StdioServerTransport());
