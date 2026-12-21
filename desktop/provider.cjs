const clouds = {
  OpenAI: ["https://api.openai.com/v1", "OPENAI_API_KEY"],
  OpenRouter: ["https://openrouter.ai/api/v1", "OPENROUTER_API_KEY"],
  NVIDIA: ["https://integrate.api.nvidia.com/v1", "NVIDIA_API_KEY"],
  Gemini: [
    "https://generativelanguage.googleapis.com/v1beta/openai",
    "GEMINI_API_KEY",
  ],
};
const defaults = {
  localOnly: true,
  url: "http://127.0.0.1:11434/v1",
  model: "",
  models: {},
  context: 8192,
  output: 2048,
  temperature: 0.2,
  strict: true,
  preset: "Supervised",
  memory: false,
  automatic: true,
  autocomplete: false,
  delay: 650,
  length: 128,
  multiline: true,
  disabledLanguages: "",
  minutes: 10,
  calls: 12,
  retries: 2,
  tokens: 50000,
  cost: 0,
  daily: 0,
  weekly: 0,
  monthly: 0,
  completionBudget: 0,
  prices: {},
  currency: "USD",
  rate: 0,
  parallel: 1,
};
function endpoint(config, provider) {
  if (provider === "Local") {
    const url = new URL(config.url);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      throw Error("Use a loopback server URL");
    if (url.hostname === "localhost") url.hostname = "127.0.0.1";
    return [url.href.replace(/\/$/, "")];
  }
  if (config.localOnly) throw Error("Local Only blocks cloud providers");
  if (!Object.hasOwn(clouds, provider)) throw Error("Unknown provider");
  const [url, key] = clouds[provider];
  const secret = require("./keys.cjs").get(provider);
  if (!secret)
    throw Error(
      "Add your " + provider + " API key in AI providers or set " + key,
    );
  return [url, secret];
}
function route(config, mode) {
  const selected = config.models[mode] || config.model;
  const [provider, ...parts] = selected.split("/");
  const model = parts.join("/");
  if (!model) throw Error("Choose a model in Models & usage first");
  const [url, key] = endpoint(config, provider);
  return { provider, model, url, key, selected };
}
async function request(url, key, signal, body) {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    redirect: "error",
    signal,
    headers: {
      "Content-Type": "application/json",
      ...(key ? { Authorization: "Bearer " + key } : {}),
    },
    body: body && JSON.stringify(body),
  });
  if (response.status === 401)
    throw Error("Key rejected (401). Check the provider and API key.");
  if (response.status === 403)
    throw Error("Access denied (403). Check key permissions and model access.");
  if (response.status === 429)
    throw Error(
      "Request limit or quota reached (429). Check your provider account.",
    );
  if (!response.ok)
    throw Error(
      "Provider returned HTTP " + response.status + " " + response.statusText,
    );
  return response.json();
}
async function discover(config, provider, signal) {
  const [url, key] = endpoint(config, provider);
  const result = await request(url + "/models", key, signal);
  if (!Array.isArray(result.data))
    throw Error("Cannot list models. Enter a model ID manually.");
  return result.data
    .filter((m) => typeof m?.id === "string")
    .map((m) => ({
      id:
        provider +
        "/" +
        (provider === "Gemini" ? m.id.replace(/^models\//, "") : m.id),
      context: m.context_length,
      capabilities: m.architecture?.input_modalities,
      pricing: m.pricing,
    }));
}
class Ledger {
  constructor(workspace) {
    this.ws = workspace;
    this.reserved = new Map();
  }
  async complete(run, messages) {
    const { config, mode, signal, id } = run;
    const { provider, model, url, key, selected } = route(config, mode);
    const limit = mode === "Complete" ? config.length : config.output;
    const input =
      Buffer.byteLength(JSON.stringify(messages)) + messages.length * 16;
    const bound = input + limit;
    if (bound > config.context)
      throw Error(
        "Context exceeds the conservative byte limit. Reduce attachments or adjust the context window.",
      );
    if (run.used + bound > run.tokens) throw Error("Task token limit reached");
    const price = config.prices[selected];
    const estimate = price
      ? (input * price.input + limit * price.output) / 1e6
      : null;
    const started = Date.now();
    const records = [...this.ws.list("usage"), ...this.reserved.values()];
    const day = new Date(started);
    day.setHours(0, 0, 0, 0);
    const month = new Date(day.getFullYear(), day.getMonth(), 1);
    const week = new Date(day);
    week.setDate(day.getDate() - ((day.getDay() + 6) % 7));
    for (const [budget, since, filter] of [
      [config.daily, day],
      [config.weekly, week],
      [config.monthly, month],
      [config.completionBudget, month, "Complete"],
      [config.cost, 0, id],
    ]) {
      if (!budget) continue;
      const relevant = records.filter(
        (r) =>
          r.time >= +since &&
          (!filter || r.mode === filter || r.run === filter),
      );
      if (estimate === null || relevant.some((r) => r.cost == null))
        throw Error(
          "Budget requires known USD rates and usage for this period",
        );
      if (relevant.reduce((sum, r) => sum + r.cost, estimate) > budget)
        throw Error("Estimated budget exceeded");
    }
    const entry = {
      time: started,
      run: id,
      mode,
      provider,
      model,
      cost: estimate,
    };
    this.reserved.set(id, entry);
    let data;
    try {
      signal.throwIfAborted();
      data = await request(url + "/chat/completions", key, signal, {
        model,
        messages,
        ...(provider === "OpenAI"
          ? { max_completion_tokens: limit }
          : { max_tokens: limit, temperature: config.temperature }),
      });
      const answer = data.choices?.[0]?.message?.content;
      if (typeof answer !== "string" || !answer.trim())
        throw Error("Empty model response");
      if (data.choices[0].finish_reason === "length")
        throw Error("Incomplete response. Increase output limit.");
      return answer;
    } catch (error) {
      entry.failed = true;
      throw error;
    } finally {
      this.reserved.delete(id);
      const usage = data?.usage;
      const prompt = usage?.prompt_tokens,
        output = usage?.completion_tokens;
      const total =
        usage?.total_tokens ??
        (Number.isFinite(prompt + output) ? prompt + output : null);
      run.used += total ?? bound;
      const reported = typeof usage?.cost === "number" ? usage.cost : null;
      const cost =
        reported ??
        (price && Number.isFinite(prompt + output)
          ? (prompt * price.input + output * price.output) / 1e6
          : null);
      this.ws.put("usage", {
        ...entry,
        cost,
        reported,
        prompt,
        output,
        total,
        ms: Date.now() - started,
        cached: usage?.prompt_tokens_details?.cached_tokens,
        reasoning: usage?.completion_tokens_details?.reasoning_tokens,
        audio: usage?.prompt_tokens_details?.audio_tokens,
      });
    }
  }
}
module.exports = { defaults, route, endpoint, discover, Ledger };
