/** The address someone meant by typing it, or null if it reads like a search. */
export function toAddress(typed: string): string | null {
  const text = typed.trim();
  if (text === "" || /\s/.test(text)) {
    return null;
  }
  if (/^https?:\/\//i.test(text)) {
    return URL.canParse(text) ? text : null;
  }
  const isLocal = /^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?(\/|$)/i.test(text);
  const isDomain = /^([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?([/?#].*)?$/i.test(text);
  if (!isLocal && !isDomain) {
    return null;
  }
  const address = `${isLocal ? "http" : "https"}://${text}`;
  return URL.canParse(address) ? address : null;
}

export function shortAddress(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}
