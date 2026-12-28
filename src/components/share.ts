"use client";
/** Hand words and a link to the phone's share sheet, or copy both where there is none. Call straight from a tap. */
export async function shareLink(text: string, url: string): Promise<"shared" | "copied" | "closed" | "failed"> {
  if (navigator.share) {
    try { await navigator.share({ title: "AIRMIND", text, url }); return "shared"; }
    catch (e) { if ((e as Error).name === "AbortError") return "closed"; }
  }
  try { await navigator.clipboard.writeText(`${text}\n\n${url}`); return "copied"; } catch { return "failed"; }
}
