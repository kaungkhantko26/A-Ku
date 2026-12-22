import { z } from "zod";
import type { DriverCreateInput, ModelCatalog, ProviderDriver, ProviderInstance } from "../contracts.ts";
import { ChatGptPlanAuthController } from "./chatgpt-plan-auth.ts";
import { chatgptAccountDirectory } from "./codex-account-home.ts";
import { createOpenAIChatRuntime } from "./openai-chat.ts";

const schema = z.object({});
const CHAT_SYSTEM = "You are ChatGPT in A Ku's chat-only mode. Help with conversation, explanations, writing, reasoning and analysis. You have no tools: you cannot edit files, execute commands, browse, control computers, schedule work or delegate to other bots. Do not claim to have performed actions. Explain steps or provide text and code for the person to use themselves.";
type ChatAuth = Pick<ChatGptPlanAuthController, "snapshot" | "models" | "accessToken" | "start" | "get" | "cancel" | "signOut" | "dispose">;

export async function createChatGptChat(input: DriverCreateInput<{}>, options: { auth?: ChatAuth; apiUrl?: string } = {}): Promise<ProviderInstance> {
  const auth = options.auth ?? new ChatGptPlanAuthController({ directory: chatgptAccountDirectory(input.instanceId) });
  let catalog: ModelCatalog = { default: "", options: [] };
  let token = "";
  const refreshModels = async () => { catalog = await auth.models(); };
  const startupModelRefresh = refreshModels().catch(() => {});
  const runtime = createOpenAIChatRuntime({
    input, driverKind: "chatgptChat", apiUrl: options.apiUrl ?? "https://api.openai.com/v1", responsesOnly: true,
    get apiKey() { return token; },
    tools: false, computerUse: false, toolUse: () => false,
    models: () => catalog, refreshModels, reasoning: true, billing: "subscription",
    requestBody: (model, messages, stream) => ({ model, messages, stream }),
    httpErrorLabel: "ChatGPT", missingKeyError: "Sign in to ChatGPT Chat in Settings → AI.", unavailableReason: "Sign in to ChatGPT Chat.", timeoutMs: 180_000,
    nativeLog: { source: "chatgpt.chat", outgoing: (_turn, messages, model) => ({ model, messageCount: messages.length }), incoming: ({ text, usage }) => ({ textLength: text.length, usage }) },
  });
  return {
    ...runtime,
    get models() { return catalog; },
    startupModelRefresh,
    snapshot: async () => ({ state: "available", version: null, billing: "subscription", chatgptPlan: true, ...await auth.snapshot() }),
    authenticationMethod: "browser-pkce",
    startAuthentication: () => auth.start(),
    getAuthentication: async id => { const status = await auth.get(id); if (status.phase === "succeeded") void refreshModels().catch(() => {}); return status; },
    cancelAuthentication: () => auth.cancel(),
    signOut: async () => { token = ""; catalog = { default: "", options: [] }; await auth.signOut(); },
    adapter: {
      ...runtime.adapter,
      sendTurn: async turn => {
        token = await auth.accessToken();
        return runtime.adapter.sendTurn({ ...turn, system: CHAT_SYSTEM, systemStable: CHAT_SYSTEM, systemStableLayout: undefined, systemVolatile: undefined, integrations: undefined });
      },
    },
    generateText: async (prompt, options) => { token = await auth.accessToken(); return runtime.generateText!(prompt, options); },
    dispose: async () => { await runtime.dispose(); await auth.dispose(); token = ""; },
  };
}

export const ChatGptChatDriver: ProviderDriver<{}> = {
  driverKind: "chatgptChat",
  metadata: { displayName: "ChatGPT Chat", supportsMultipleInstances: true, access: "subscription", signInAccount: "ChatGPT" },
  models: { default: "", options: [] },
  install: { docsUrl: "https://learn.chatgpt.com/docs/auth" },
  decodeConfig: raw => schema.parse(raw ?? {}), defaultConfig: () => ({}), create: input => createChatGptChat(input),
};
