import { z } from "zod";

import { env } from "@/env";
import type { ConnectorId } from "@/lib/connectors";
import {
  MEMORY_BUDGET,
  MEMORY_MAX_LENGTH,
  type MemoryCommand,
  type MemorySource,
  sameMemory,
} from "@/lib/memory";
import { looksLikeSecret } from "@/lib/secrets";
import { repositorySchema } from "@/lib/triggers";
import type { IncomingTrigger } from "@/server/connectors/types";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";

const SUGGESTIONS_PER_TURN = 5;
const RECALL_LIMIT = 10;

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

function forRepository(repository: string | null): Prisma.MemoryWhereInput {
  return repository
    ? {
        OR: [
          { repository: null },
          {
            repository: { equals: escapeLike(repository), mode: "insensitive" },
          },
        ],
      }
    : {};
}

export function duplicateScope(
  repository: string | null,
): Prisma.MemoryWhereInput {
  return repository ? forRepository(repository) : { repository: null };
}

const suggestionSchema = z.object({
  content: z.string().trim().min(1).max(MEMORY_MAX_LENGTH),
  repository: repositorySchema.nullish().catch(null),
});

async function findDuplicate(
  workspaceId: string,
  content: string,
  repository: string | null,
) {
  const memories = await db.memory.findMany({
    where: { workspaceId, ...duplicateScope(repository) },
    select: { id: true, content: true, status: true },
  });
  return memories.find((memory) => sameMemory(memory.content, content));
}

async function rememberFromMention({
  workspaceId,
  connector,
  content,
  repository,
  authorName,
  sourceUrl,
}: {
  workspaceId: string;
  connector: ConnectorId;
  content: string;
  repository: string | null;
  authorName: string | null;
  sourceUrl: string;
}) {
  const duplicate = await findDuplicate(workspaceId, content, repository);
  if (duplicate?.status === "ACTIVE") return { created: false };

  if (duplicate) {
    await db.memory.update({
      where: { id: duplicate.id },
      data: {
        status: "ACTIVE",
        content,
        repository,
        source: "mention" satisfies MemorySource,
        connector,
        authorName,
        sourceUrl,
      },
    });
    return { created: true };
  }

  await db.memory.create({
    data: {
      workspaceId,
      content,
      repository,
      source: "mention" satisfies MemorySource,
      connector,
      authorName,
      sourceUrl,
    },
  });
  return { created: true };
}

export async function saveSuggestions(
  session: {
    id: string;
    workspaceId: string;
    connector: string;
    url: string | null;
  },
  output: string,
) {
  const suggestions = output
    .split("\n")
    .flatMap((line) => {
      try {
        const parsed = suggestionSchema.safeParse(JSON.parse(line));
        return parsed.success ? [parsed.data] : [];
      } catch {
        return [];
      }
    })
    .slice(0, SUGGESTIONS_PER_TURN);

  for (const suggestion of suggestions) {
    if (looksLikeSecret(suggestion.content)) continue;
    const duplicate = await findDuplicate(
      session.workspaceId,
      suggestion.content,
      suggestion.repository ?? null,
    );
    if (duplicate) continue;
    await db.memory.create({
      data: {
        workspaceId: session.workspaceId,
        content: suggestion.content,
        repository: suggestion.repository ?? null,
        status: "SUGGESTED",
        source: "session" satisfies MemorySource,
        connector: session.connector,
        sessionId: session.id,
        sourceUrl: session.url,
      },
    });
  }
}

export async function memoriesForSession(
  workspaceId: string,
  repository: string | null,
) {
  const memories = await db.memory.findMany({
    where: {
      workspaceId,
      status: "ACTIVE",
      ...forRepository(repository),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { content: true, repository: true },
  });

  const lines: string[] = [];
  let used = 0;
  for (const memory of memories) {
    const line = `- ${memory.content.replace(/\s+/g, " ")}${memory.repository && !repository ? ` (${memory.repository})` : ""}`;
    if (used + line.length > MEMORY_BUDGET) break;
    lines.push(line);
    used += line.length;
  }
  return lines;
}

function quoteMemory(content: string) {
  return `“${content.replace(/\s+/g, " ")}”`;
}

export async function runMemoryCommand({
  workspaceId,
  connector,
  incoming,
  command,
}: {
  workspaceId: string;
  connector: ConnectorId;
  incoming: IncomingTrigger;
  command: MemoryCommand;
}): Promise<{ reply: string; activity?: { summary: string; body: string } }> {
  const repository = connector === "github" ? incoming.repository : null;
  const where = repository ? ` in ${repository}` : "";
  const manage = `Everything I remember is under Settings → Memory in Clandestine: ${new URL("/settings/memory", env.NEXT_PUBLIC_BASE_URL).toString()}`;
  const scope: Prisma.MemoryWhereInput = {
    workspaceId,
    status: "ACTIVE",
    ...forRepository(repository),
  };

  if (command.type === "remember") {
    const { content } = command;
    if (content.length > MEMORY_MAX_LENGTH) {
      return {
        reply: `That's too long to remember. Keep it under ${MEMORY_MAX_LENGTH} characters.`,
      };
    }
    if (looksLikeSecret(content)) {
      return {
        reply:
          "That looks like it contains a secret, so I didn't save it. Keep keys and tokens out of memory.",
      };
    }
    const { created } = await rememberFromMention({
      workspaceId,
      connector,
      content,
      repository,
      authorName: incoming.actor?.name ?? null,
      sourceUrl: incoming.subject.url,
    });
    return created
      ? {
          reply: `Got it. I'll remember that${where}.\n\n${manage}`,
          activity: {
            summary: `saved a memory${repository ? ` for ${repository}` : ""}`,
            body: content,
          },
        }
      : { reply: "I already remember that." };
  }

  if (command.type === "forget") {
    const matches = await db.memory.findMany({
      where: {
        ...scope,
        content: { contains: escapeLike(command.query), mode: "insensitive" },
      },
      select: { id: true, content: true },
      take: 4,
    });
    const [match] = matches;
    if (!match) return { reply: "I don't remember anything like that." };
    if (matches.length > 1) {
      return {
        reply: [
          "That matches more than one thing I remember:",
          matches
            .slice(0, 3)
            .map(({ content }) => `- ${quoteMemory(content)}`)
            .join("\n"),
          `Say a bit more so I know which one to forget. ${manage}`,
        ].join("\n\n"),
      };
    }
    await db.memory.delete({ where: { id: match.id } });
    return {
      reply: `Done. I've forgotten ${quoteMemory(match.content)}.`,
      activity: { summary: "forgot a memory", body: match.content },
    };
  }

  const memories = await db.memory.findMany({
    where: scope,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { content: true, repository: true },
    take: RECALL_LIMIT + 1,
  });
  if (!memories.length) {
    return {
      reply: `I don't remember anything${where} yet. Mention me with “remember …” to teach me something.`,
    };
  }
  return {
    reply: [
      `Here's what I remember${where}:`,
      memories
        .slice(0, RECALL_LIMIT)
        .map(
          ({ content, repository: scoped }) =>
            `- ${content.replace(/\s+/g, " ")}${scoped && !repository ? ` (${scoped})` : ""}`,
        )
        .join("\n"),
      memories.length > RECALL_LIMIT
        ? `That's the latest ${RECALL_LIMIT}. ${manage}`
        : manage,
    ].join("\n\n"),
  };
}
