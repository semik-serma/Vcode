async function readStream(response, onDelta) {
  const decoder = new TextDecoder();
  let buffer = "",
    content = "",
    usage,
    finish;
  function consume(line) {
    if (!line.startsWith("data:")) return;
    const body = line.slice(5).trim();
    if (!body || body === "[DONE]") return;
    let event;
    try {
      event = JSON.parse(body);
    } catch {
      throw Error("Invalid provider stream");
    }
    if (event.error) throw Error("Provider interrupted the response");
    if (event.usage) usage = event.usage;
    const choice = event.choices?.[0];
    if (choice?.finish_reason) finish = choice.finish_reason;
    const text = choice?.delta?.content;
    if (typeof text === "string" && text) {
      content += text;
      onDelta?.(text);
    }
  }
  for await (const bytes of response.body) {
    buffer += decoder.decode(bytes, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines) consume(line);
  }
  consume(buffer + decoder.decode());
  if (!finish) throw Error("Connection ended before the response finished");
  return { choices: [{ message: { content }, finish_reason: finish }], usage };
}
module.exports = { readStream };
