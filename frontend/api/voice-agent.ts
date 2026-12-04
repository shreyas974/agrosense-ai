import {
  KANMANI_AGENT_VERSION,
  runKanmaniVoiceAgent,
  type KanmaniAgentRequest,
} from '../src/lib/kanmaniVoiceAgent.js';

export function GET(): Response {
  return Response.json(
    {
      status: 'ok',
      agentVersion: KANMANI_AGENT_VERSION,
      runtime: 'vercel-serverless',
      scope: 'kanmani-agrosense-website-only',
      guardrails: ['prompt-injection', 'unsafe-dosage', 'off-topic', 'no-hardware-supremacy-claims'],
      languages: ['en', 'kn'],
    },
    { status: 200 }
  );
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as Partial<KanmaniAgentRequest>;
    const result = runKanmaniVoiceAgent({
      message: typeof body.message === 'string' ? body.message : '',
      lang: body.lang === 'kn' ? 'kn' : 'en',
      voice: body.voice === 'MALE' ? 'MALE' : 'FEMALE',
      currentPath: typeof body.currentPath === 'string' ? body.currentPath : undefined,
      latestScan: body.latestScan ?? null,
    });

    return Response.json(
      {
        ...result,
        runtime: 'vercel-serverless',
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch {
    return Response.json(
      {
        error: 'Invalid JSON payload for Kanmani local voice agent.',
        agentVersion: KANMANI_AGENT_VERSION,
      },
      { status: 400 }
    );
  }
}
