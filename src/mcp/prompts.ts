import type { McpServer } from '@modelcontextprotocol/server';
import { ProtocolError, ProtocolErrorCode } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';

import { commandCatalog, renderInstruction, type Command } from './command-catalog.js';

function typedArguments(command: Command, values: Record<string, string | undefined>) {
  const typed: Record<string, unknown> = {};
  for (const argument of command.arguments) {
    const value = values[argument.name];
    if (value === undefined || (value === '' && !argument.required)) continue;
    if (value === '') throw new Error('Campo obrigatório vazio');
    if (argument.type === 'integer') {
      if (!/^[0-9]+$/.test(value)) throw new Error('Inteiro inválido');
      const number = Number(value);
      if (!Number.isSafeInteger(number)) throw new Error('Inteiro fora do limite seguro');
      typed[argument.name] = number;
    } else if (argument.type === 'paths') typed[argument.name] = JSON.parse(value);
    else typed[argument.name] = value;
  }
  return command.inputSchema.parse(typed);
}

export function registerPrompts(server: McpServer): void {
  for (const command of commandCatalog) {
    const shape: Record<string, z.ZodString | z.ZodOptional<z.ZodString>> = {};
    for (const argument of command.arguments) {
      const field = z
        .string()
        .describe(argument.type === 'paths' ? 'Array de paths em JSON' : argument.name);
      shape[argument.name] = argument.required ? field : field.optional();
    }
    server.registerPrompt(
      command.promptName,
      {
        description: command.description,
        argsSchema: z.strictObject(shape),
      },
      (values) => {
        try {
          const typed = typedArguments(command, values);
          return {
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: renderInstruction(command.toolName, JSON.stringify(typed)),
                },
              },
            ],
          };
        } catch {
          throw new ProtocolError(
            ProtocolErrorCode.InvalidParams,
            'Argumentos inválidos para o comando TDD ERP',
          );
        }
      },
    );
  }
}
